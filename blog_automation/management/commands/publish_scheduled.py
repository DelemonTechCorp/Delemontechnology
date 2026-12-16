from django.core.management.base import BaseCommand

from blog_automation.services.publisher import publish_due


class Command(BaseCommand):
    help = "Publish scheduled blogs whose planned time has arrived."

    def handle(self, *args, **opts):
        self.stdout.write(f"{publish_due()} blog(s) published.")