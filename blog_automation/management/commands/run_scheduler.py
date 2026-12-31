import logging
from zoneinfo import ZoneInfo

from apscheduler.schedulers.blocking import BlockingScheduler
from apscheduler.triggers.cron import CronTrigger
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import close_old_connections

log = logging.getLogger(__name__)


def generate_job():
    close_old_connections()
    try:
        call_command("daily_generate")
    except Exception:
        log.exception("daily_generate failed")
    finally:
        close_old_connections()


def publish_job():
    close_old_connections()
    try:
        call_command("publish_scheduled")
    except Exception:
        log.exception("publish_scheduled failed")
    finally:
        close_old_connections()


def backup_job():
    close_old_connections()
    try:
        call_command("backup_blogs")
    except Exception:
        log.exception("backup_blogs failed")
    finally:
        close_old_connections()


class Command(BaseCommand):
    help = "Runs daily blog generation, publishes scheduled blogs and backs up the blogs."

    def add_arguments(self, parser):
        parser.add_argument("--generate-now", action="store_true",
                            help="Generate immediately, then keep scheduling.")

    def handle(self, *args, **opts):
        tz = ZoneInfo(settings.BLOG_GENERATE_TIMEZONE)
        hour, minute = settings.BLOG_GENERATE_TIME

        sched = BlockingScheduler(timezone=tz)
        sched.add_job(generate_job, CronTrigger(hour=hour, minute=minute, timezone=tz),
                      id="daily_generate", max_instances=1, coalesce=True,
                      misfire_grace_time=3600)
        sched.add_job(publish_job, "interval", minutes=1, id="publish_scheduled",
                      max_instances=1, coalesce=True)
        sched.add_job(backup_job, CronTrigger(hour=23, minute=30, timezone="Asia/Dubai"),
                      id="backup_blogs", max_instances=1, coalesce=True,
                      misfire_grace_time=3600)

        self.stdout.write(f"Scheduler started: generate daily at {hour:02d}:{minute:02d} "
                          f"({settings.BLOG_GENERATE_TIMEZONE}), publish check every minute, "
                          "blog backup daily at 23:30 (Asia/Dubai).")
        if opts["generate_now"]:
            generate_job()
        try:
            sched.start()
        except (KeyboardInterrupt, SystemExit):
            self.stdout.write("Scheduler stopped.")