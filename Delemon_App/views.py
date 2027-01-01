from django.shortcuts import render, get_object_or_404,redirect
from .models import *
from django.core.paginator import Paginator
from django.db.models import Q
import logging
import threading
from email.utils import parseaddr
from django.contrib import messages
import logging

from django.core.mail import EmailMultiAlternatives, send_mail
from django.utils.html import escape

from . import antispam

logger = logging.getLogger(__name__)
from django.conf import settings
import requests
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.http import HttpResponse
from math import ceil


from django.utils.functional import cached_property
# Create your views here.

def base(request):
    
    return render(request, 'base.html')

def home(request):
    latest_blogs = Blog.objects.order_by('-created_at')[:3]
    return render(request, 'main/home.html', {'latest_blogs': latest_blogs})

# def homenew(request):
#     latest_blogs = Blog.objects.order_by('-created_at')[:3]
#     return render(request, 'main/homenew.html', {'latest_blogs': latest_blogs})

def robots_txt(request):
    lines = [
        "User-agent: *",
        "Disallow: /admin/",
        "Disallow: /ckeditor/",
        "Allow: /",
        "",
        "Sitemap: https://www.delemontechnology.com/sitemap.xml",
    ]
    return HttpResponse("\n".join(lines), content_type="text/plain")

def about(request):
    return render(request, 'main/about.html')

def clinical(request):
    return render(request, 'main/xopp-clinical.html')

def privacy(request):
    return render(request, 'main/privacy.html')

def terms(request):
    return render(request, 'main/terms.html')

def contact(request):
    return render(request, 'main/contact.html')

def services(request):
    return render(request, 'main/services.html')

def careers(request):
    return render(request, 'main/careers.html')

def digital(request):
    return render(request, 'services/marketing_advertising/digital.html')

def web(request):
    return render(request, 'services/design/web.html')

def lead_generation(request):
    return render(request, 'main/lead_generation.html')

def real_estate_lead_agency(request):
    return render(request, 'services/marketing_advertising/real_estate_lead_agency.html')

def google_ads_agency_real_estate(request):
    return render(request, 'services/marketing_advertising/google_ads_agency_real_estate.html')

def restaurant_marketing(request):
    return render(request, "services/marketing_advertising/restaurant_marketing.html")

def yacht_marketing(request):
    return render(request, "services/marketing_advertising/yacht_marketing.html")


def healthcare_marketing(request):
    return render(request, "services/marketing_advertising/healthcare_marketing.html")


def professional_services(request):
    return render(request, "services/marketing_advertising/professional_services.html")


def manufacturing_marketing(request):
    return render(request, "services/marketing_advertising/manufacturing_marketing.html")


def fmcg_marketing(request):
    return render(request, "services/marketing_advertising/fmcg_marketing.html")


def holiday_homes(request):
    return render(request, "services/marketing_advertising/holiday_homes.html")


def renovation_interior(request):
    return render(request, "services/marketing_advertising/renovation_interior.html")

def meta_ads_agency_dubai(request):
    return render(request, "services/marketing_advertising/meta_ads_agency_dubai.html")

def tiktok_advertising_agency_dubai(request):
    return render(request, "services/marketing_advertising/tiktok_advertising_agency_dubai.html")

def ecommerce_website_development_dubai(request):
    return render(request, 'services/marketing_advertising/ecommerce-website-development-dubai.html')

def social_media_marketing_agency_dubai(request):
    return render(request, 'services/marketing_advertising/social-media-marketing-agency-dubai.html')
# def team(request):
#     team_members = TeamModel.objects.all()
#     return render(request, 'main/team.html', {'team_members': team_members})

def iphone(request):
    return render(request, 'services/web_app_development/iphone.html')
def android(request):
    return render(request, 'services/web_app_development/android.html')
def flutter(request):
    return render(request, 'services/web_app_development/flutter.html')
def mobile(request):
    return render(request, 'services/web_app_development/mobile.html')
def wordpress(request):
    return render(request,'services/web_app_development/wordpress.html')
def ecommerce(request):
    return render(request, 'services/web_app_development/ecommerce.html')
def woocommerce(request):
    return render(request, 'services/web_app_development/woocommerce.html')
def shopify(request):
    return render(request,'services/web_app_development/shopify.html')
def magento(request):
    return render(request,'services/web_app_development/magento.html')
def customeweb(request):
    return render(request,'services/software_development/customeweb.html')
def python(request):
    return render(request,'services/software_development/python.html')
def react(request):
    return render(request,'services/software_development/react.html')
def blockchain(request):
    return render(request,'services/software_development/blockchain.html')
def java(request):
    return render(request,'services/software_development/java.html')
def php(request):
    return render(request,'services/software_development/php.html')
def angular(request):
    return render(request,'services/software_development/angular.html')
def softwaretesting(request):
    return render(request,'services/software_development/softwaretesting.html')
def nodejs(request):
    return render(request,'services/software_development/nodejs.html')
def dotnet(request):
    return render(request,'services/software_development/dotnet.html')
def uiux(request):
    return render(request, 'services/design/uiux.html')
def advertising(request):
    return render(request, 'services/marketing_advertising/advertising.html')
def animation(request):
    return render(request, 'services/design/animation.html')
def branding(request):
    return render(request,'services/marketing_advertising/branding.html')
def email(request):
    return render(request,'services/marketing_advertising/email.html')
def research(request):
    return render(request,'services/marketing_advertising/research.html')
def influencer(request):
    return render(request,'services/marketing_advertising/influencer.html')
def digital_design(request):
    return render(request,'services/design/digital_design.html')
def logo_design(request):
    return render(request,'services/design/logo_design.html')
def product_design(request):
    return render(request,'services/design/product_design.html')
def graphic_design(request):
    return render(request,'services/design/graphic.html')
def print_design(request):
    return render(request,'main/print_design.html')
def projects(request):
    return render(request, 'main/projects.html')
def luxuryacres(request):
    return render(request, 'main/luxuryacres.html')

def chronocorp(request):
    return render(request, 'main/chronocorp.html')

def ppc(request):
    return render(request, 'services/marketing_advertising/ppc.html')

def seo(request):
    return render(request, 'services/marketing_advertising/seo.html')

def pps(request):
    return render(request, 'main/podcastp.html')

def sem(request):
    return render(request, 'main/sem.html')

def content(request):
    return render(request, 'services/marketing_advertising/content.html')
def marketing(request):
    return render(request, 'services/marketing_advertising/leades.html')

def chatgpt(request):
    return render(request, 'services/marketing_advertising/chatgpt.html')
def googleads(request):
    return render(request, 'services/marketing_advertising/googleads.html')

def realestate_seo(request):
    return render(request, 'services/marketing_advertising/realestate_seo.html')

def realestate_marketing(request):
    return render(request, 'services/marketing_advertising/realestate_marketing.html')


def social(request):
    return render(request, 'services/marketing_advertising/social.html')

# Cards on the off-plan campaigns page. Fill in verified details and they replace the "coming soon" text.
# image: path inside static/, e.g. 'img/my-project.webp'. Numbers show only when leads, cpl and meetings are all set.
OFFPLAN_CAMPAIGNS = [
    {'area_key': 'marina', 'area': 'Dubai Marina', 'name': '', 'developer': '', 'image': '', 'leads': '', 'cpl': '', 'meetings': '', 'url': ''},
    {'area_key': 'business-bay', 'area': 'Business Bay', 'name': '', 'developer': '', 'image': '', 'leads': '', 'cpl': '', 'meetings': '', 'url': ''},
    {'area_key': 'downtown', 'area': 'Downtown', 'name': '', 'developer': '', 'image': '', 'leads': '', 'cpl': '', 'meetings': '', 'url': ''},
    {'area_key': 'jvc', 'area': 'JVC', 'name': '', 'developer': '', 'image': '', 'leads': '', 'cpl': '', 'meetings': '', 'url': ''},
]

def offplan_campaigns(request):
    return render(request, 'services/marketing_advertising/offplan_campaigns.html', {'campaigns': OFFPLAN_CAMPAIGNS})
def areas_we_market(request):
    return render(request, "main/area_market.html")

def real_estate_agency_abudhabi(request):
    return render(request, 'services/marketing_advertising/real_estate_agency_abudhabi.html')

def real_estate_agency_ajman(request):
    return render(request, 'services/marketing_advertising/real_estate_agency_ajman.html')

def real_estate_agency_sharjah(request):
    return render(request, 'services/marketing_advertising/real_estate_agency_sharjah.html')

def digital_marketing_umm_al_quwain(request):
    return render(request, 'services/marketing_advertising/digital_marketing_umm_al_quwain.html')

def digital_marketing_ras_al_khaimah(request):
    return render(request, 'services/marketing_advertising/digital_marketing_ras_al_khaimah.html')

def whoweare(request):
    return render(request, 'main/whoweare.html')

def realestate(request):
    return render(request, 'main/realestate.html')
def homenew(request):
    return render(request, 'main/Homenew.html')
def homenew(request):
    return render(request, 'main/Homenew.html')

def crm_lead(request):
    return render(request, 'main/crm_result.html')

def landingservice(request):
    return render(request, 'main/landingservice.html')

class FeaturedPaginator(Paginator):
    """Page 1 holds one extra post for the featured card."""

    @cached_property
    def num_pages(self):
        return ceil(max(self.count - 1, 1) / self.per_page)

    def page(self, number):
        number = self.validate_number(number)
        bottom = 0 if number == 1 else (number - 1) * self.per_page + 1
        top = number * self.per_page + 1
        return self._get_page(self.object_list[bottom:top], number, self)


def blog(request):
    blogs = Blog.objects.all().order_by('-created_at')
    query = request.GET.get('q', '').strip()[:100]
    # Titles only; every word typed must appear in the title, in any order
    for word in query.split():
        blogs = blogs.filter(title__icontains=word)

    # Search results have no featured card, so they use normal pagination
    paginator_class = Paginator if query else FeaturedPaginator
    paginator = paginator_class(blogs, 6)

    page_obj = paginator.get_page(request.GET.get('page'))
    page_range = paginator.get_elided_page_range(page_obj.number, on_each_side=1, on_ends=1)

    return render(request, 'main/blog.html', {
        'page_obj': page_obj,
        'blogs': blogs,
        'query': query,
        'page_range': page_range,
    })

logger = logging.getLogger(__name__)

def news_detail(request, slug):
    news = get_object_or_404(News, slug=slug)
    latest_blogs = Blog.objects.order_by('-created_at')[:4]
    news_items = News.objects.filter(is_published=True).order_by('-published_date')
    related_news_items = news_items.exclude(id=news.id)[:3]
    canonical_url = request.build_absolute_uri()

    return render(request, 'main/news_detail.html', {
        'news': news,
        'related_news_items': related_news_items,
        'latest_blogs': latest_blogs,
        ' canonical_url':canonical_url
    })


def blog_detail(request, slug):
    blog = get_object_or_404(Blog, slug=slug)
    related_blogs = Blog.objects.exclude(id=blog.id).order_by('-created_at')[:4]
    canonical_url = request.build_absolute_uri()
    faqs = blog.faqs.all()   # 👈 fetch related FAQs
    return render(request, 'main/blog_detail.html', {'blog': blog, 'related_blogs': related_blogs,'faqs': faqs ,'canonical_url':canonical_url})







from django.db.models import Case, When, Value, IntegerField
from .models import TeamModel

# def team(request):
#     # Define the updated required order of designations
#     order = [
#         'Developer',
#         'Graphic Designer',
#         'Video Editer',
#         'Content Writer',
#         'Digital Marketing',
#         'Admin',
#         'Sales Executive'
#     ]

#     # Ordering logic using Case and When to enforce custom ordering
#     ordering = Case(
#         *[When(designation=role, then=Value(index)) for index, role in enumerate(order)],
#         output_field=IntegerField()
#     )

#     # Get all team members and order them based on the custom order
#     teams = TeamModel.objects.all().order_by(ordering)

#     # Filter by designation individually to pass separately to the template
#     graphic = teams.filter(designation='Graphic Designer')
#     digital = teams.filter(designation='Digital Marketing')
#     devop = teams.filter(designation='Developer')
#     video = teams.filter(designation='Video Editer')
#     content = teams.filter(designation='Content Writer')
#     admin = teams.filter(designation='Admin')
#     sales = teams.filter(designation='Sales Executive')

#     # Prepare the context dictionary
#     context = {
#         'teams': teams,
#         'graphic': graphic,
#         'digital': digital,
#         'devop': devop,
#         'video': video,
#         'content': content,
#         'admin': admin,
#         'sales': sales,
#     }

#     return render(request, 'main/team.html', context)

from django.db.models import Case, When, Value, IntegerField, F
from django.shortcuts import render
from .models import TeamModel

# def team(request):
#     # Define the required order of designations
#     order = [
#         'Developer',
#         'Graphic Designer',
#         'Video Editer',
#         'Content Writer',
#         'Digital Marketing',
#         'Admin',
#         'Sales Executive'
#     ]
    

#     # Ordering logic using Case and When to enforce custom ordering
#     ordering = Case(
#         *[When(designation=role, then=Value(index)) for index, role in enumerate(order)],
#         output_field=IntegerField()
#     )

#     # Define default company contact details
#     default_contact = {
#         'phone': '+971503482299',
#         'whatsapp': '+971503482299',
#         'instagram': 'delemon_technology',
#         'linkdln': 'https://www.linkedin.com/company/delemon-technology',
#         'mail': 'sales@delemontechnology.com'
#     }

#     # Get all team members and order them based on the custom order
#     teams = TeamModel.objects.all().order_by(ordering)

#     # Assign default values if contact details are missing
#     for member in teams:
#         member.phone = member.phone or default_contact['phone']
#         member.whatsapp = member.whatsapp or default_contact['whatsapp']
#         member.instagram = member.instagram or default_contact['instagram']
#         member.linkdln = member.linkdln or default_contact['linkdln']
#         member.mail = member.mail or default_contact['mail']

#     # Filter by designation individually to pass separately to the template
#     graphic = teams.filter(designation='Graphic Designer')
#     digital = teams.filter(designation='Digital Marketing')
#     devop = teams.filter(designation='Developer')
#     video = teams.filter(designation='Video Editer')
#     content = teams.filter(designation='Content Writer')
#     admin = teams.filter(designation='Admin')
#     sales = teams.filter(designation='Sales Executive')

#     # Prepare the context dictionary
#     context = {
#         'teams': teams,
#         'graphic': graphic,
#         'digital': digital,
#         'devop': devop,
#         'video': video,
#         'content': content,
#         'admin': admin,
#         'sales': sales,
#     }

#     return render(request, 'main/team.html', context)

def team(request):
    # Admin-set display_order comes first; ties fall back to this role order, then name
    order = [
        'Manager',
        'Human Resources',
        'Developer',
        'Graphic Designer',
        'Video Editer',
        'Content Writer',
        'Digital Marketing',
        'Admin',
        'Sales Executive',
    ]

    ordering = Case(
        *[When(designation=role, then=Value(i)) for i, role in enumerate(order)],
        default=Value(len(order)),
        output_field=IntegerField(),
    )

    default_contact = {
        'phone': '+971503482299',
        'whatsapp': '+971503482299',
        'instagram': 'delemon_technology',
        'linkdln': 'https://www.linkedin.com/company/delemon-technology',
        'mail': 'sales@delemontechnology.com',
    }

    # Skip the CEO here only if the CEO is also saved in the database with post="CEO"
    members = TeamModel.objects.exclude(post__iexact='CEO')

    # Members without a number (blank or 0) fill the page in role order, then name
    teams = list(
        members.filter(Q(display_order__isnull=True) | Q(display_order=0)).order_by(ordering, 'name')
    )

    # A number from the admin panel is the exact position on the page
    # (8 = 8th card). Ties keep role/name order; numbers past the end go last.
    last_index = -1
    for member in members.filter(display_order__gte=1).order_by('display_order', ordering, 'name'):
        index = max(member.display_order - 1, last_index + 1)
        index = min(index, len(teams))
        teams.insert(index, member)
        last_index = index

    for member in teams:
        member.phone = member.phone or default_contact['phone']
        member.whatsapp = member.whatsapp or default_contact['whatsapp']
        member.instagram = member.instagram or default_contact['instagram']
        member.linkdln = member.linkdln or default_contact['linkdln']
        member.mail = member.mail or default_contact['mail']

    def by(role):
        return [m for m in teams if m.designation == role]

    context = {
        'teams': teams,  # already ordered: Manager, HR, then the rest
        'managers': by('Manager'),
        'hr': by('Human Resources'),
        'graphic': by('Graphic Designer'),
        'digital': by('Digital Marketing'),
        'devop': by('Developer'),
        'video': by('Video Editer'),
        'content': by('Content Writer'),
        'admin': by('Admin'),
        'sales': by('Sales Executive'),
    }
    context['ops_count'] = sum(len(context[k]) for k in ('managers', 'hr', 'admin', 'sales'))

    return render(request, 'main/team.html', context)
def news_list(request):
    """
    View to display a list of published news articles with pagination.
    """
    # Fetch all published news ordered by published_date (newest first)
    news_items = News.objects.filter(is_published=True).order_by('-published_date')

    # Paginate the results (6 news per page)
    paginator = Paginator(news_items, 6)
    page_number = request.GET.get('page')  # Get the page number from the query parameter
    page_obj = paginator.get_page(page_number)  # Get the appropriate page object

    context = {
        'page_obj': page_obj,  # Pass the paginated object to the template
        'page_range': paginator.get_elided_page_range(page_obj.number, on_each_side=1, on_ends=1),
    }
    return render(request, 'main/news.html', context)


def news_detail(request, slug):
    news = get_object_or_404(News, slug=slug)
    latest_blogs = Blog.objects.order_by('-created_at')[:4]
    news_items = News.objects.filter(is_published=True).order_by('-published_date')
    related_news_items = news_items.exclude(id=news.id)[:3]

    return render(request, 'main/news_detail.html', {
        'news': news,
        'related_news_items': related_news_items,
        'latest_blogs': latest_blogs,
    })






from django.http import HttpResponse
from django.urls import reverse
from django.utils import timezone
from .models import Blog, News


def sitemap(request):
    # Define the base domain
    base_url = request.build_absolute_uri('/')[:-1].strip('/')

    # Define static pages with priorities
    static_pages = [
        {'loc': reverse('home'), 'priority': '1.0'},
        {'loc': reverse('about'), 'priority': '0.8'},
        {'loc': reverse('privacy'), 'priority': '0.8'},
        {'loc': reverse('terms'), 'priority': '0.8'},
        {'loc': reverse('contact'), 'priority': '0.9'},
        {'loc': reverse('services'), 'priority': '0.9'},
        {'loc': reverse('careers'), 'priority': '0.7'},
        {'loc': reverse('digital'), 'priority': '0.7'},
        {'loc': reverse('web'), 'priority': '0.7'},
        {'loc': reverse('mobile'), 'priority': '0.7'},
        {'loc': reverse('ecommerce'), 'priority': '0.7'},
        {'loc': reverse('uiux'), 'priority': '0.7'},
        {'loc': reverse('animation'), 'priority': '0.7'},
        {'loc': reverse('projects'), 'priority': '0.7'},
        {'loc': reverse('luxuryacres'), 'priority': '0.7'},
        {'loc': reverse('chronocorp'), 'priority': '0.7'},
        {'loc': reverse('ppc'), 'priority': '0.7'},
        {'loc': reverse('seo'), 'priority': '0.7'},
        {'loc': reverse('content'), 'priority': '0.7'},
        {'loc': reverse('social'), 'priority': '0.7'},
        {'loc': reverse('realestate'), 'priority': '0.7'},
        {'loc': reverse('offplan_campaigns'), 'priority': '0.7'},
        {'loc': reverse('whoweare'), 'priority': '0.7'},
        {'loc': reverse('team'), 'priority': '0.7'},
        {'loc': reverse('blog'), 'priority': '0.8'},
        {'loc': reverse('news_list'), 'priority': '0.8'},

        # Added pages
        {'loc': reverse('areas_we_market'), 'priority': '0.7'},
        {'loc': reverse('restaurant_marketing'), 'priority': '0.8'},
        {'loc': reverse('yacht_marketing'), 'priority': '0.8'},
        {'loc': reverse('healthcare_marketing'), 'priority': '0.8'},
        {'loc': reverse('professional_services'), 'priority': '0.8'},
        {'loc': reverse('manufacturing_marketing'), 'priority': '0.8'},
        {'loc': reverse('fmcg_marketing'), 'priority': '0.8'},
        {'loc': reverse('holiday_homes'), 'priority': '0.8'},
        {'loc': reverse('renovation_interior'), 'priority': '0.8'},
        {'loc': reverse('website_audit'), 'priority': '0.7'},
        {'loc': reverse('crm_lead_response'), 'priority': '0.7'},
        {'loc': reverse('ai_automation'), 'priority': '0.8'},
        {'loc': reverse('whatsapp_automation'), 'priority': '0.8'},
        {'loc': reverse('ai_marketing_automation'), 'priority': '0.8'},
        {'loc': reverse('industries'), 'priority': '0.8'},
        {'loc': reverse('ai_video_editing'), 'priority': '0.8'},
        {'loc': reverse('social_media_automation'), 'priority': '0.8'},
        {'loc': reverse('whatsapp_marketing'), 'priority': '0.8'},
        {'loc': reverse('ai_search'), 'priority': '0.8'},
        {'loc': reverse('ai_development'), 'priority': '0.8'},
        {'loc': reverse('xopp_platform'), 'priority': '0.8'},
        {'loc': reverse('lead_generation'), 'priority': '0.7'},
        {'loc': reverse('ios'), 'priority': '0.7'},
        {'loc': reverse('android'), 'priority': '0.7'},
        {'loc': reverse('flutter'), 'priority': '0.7'},
        {'loc': reverse('react'), 'priority': '0.7'},
        {'loc': reverse('clinical'), 'priority': '0.7'},
        {'loc': reverse('product_design'), 'priority': '0.7'},
        {'loc': reverse('print_design'), 'priority': '0.7'},
        {'loc': reverse('graphic'), 'priority': '0.7'},
        {'loc': reverse('pps'), 'priority': '0.7'},
        {'loc': reverse('sem'), 'priority': '0.7'},
        {'loc': reverse('advertising'), 'priority': '0.7'},
        {'loc': reverse('angular'), 'priority': '0.7'},
        {'loc': reverse('blockchain'), 'priority': '0.7'},
        {'loc': reverse('branding'), 'priority': '0.7'},
        {'loc': reverse('customeweb'), 'priority': '0.7'},
        {'loc': reverse('digital_design'), 'priority': '0.7'},
        {'loc': reverse('dotnet'), 'priority': '0.7'},
        {'loc': reverse('email'), 'priority': '0.7'},
        {'loc': reverse('influencer'), 'priority': '0.7'},
        {'loc': reverse('java'), 'priority': '0.7'},
        {'loc': reverse('logo_design'), 'priority': '0.7'},
        {'loc': reverse('magento'), 'priority': '0.7'},
        {'loc': reverse('research'), 'priority': '0.7'},
        {'loc': reverse('nodejs'), 'priority': '0.7'},
        {'loc': reverse('php'), 'priority': '0.7'},
        {'loc': reverse('python'), 'priority': '0.7'},
        {'loc': reverse('shopify'), 'priority': '0.7'},
        {'loc': reverse('softwaretesting'), 'priority': '0.7'},
        {'loc': reverse('woocommerce'), 'priority': '0.7'},
        {'loc': reverse('wordpress'), 'priority': '0.7'},
        {'loc': reverse('chatgpt'), 'priority': '0.7'},
        {'loc': reverse('marketing'), 'priority': '0.7'},
        {'loc': reverse('real-estate-seo-service-uae'), 'priority': '0.7'},
        {'loc': reverse('real-estate-social-media-marketing-uae'), 'priority': '0.7'},
        {'loc': reverse('googleads'), 'priority': '0.7'},
        {'loc': reverse('real_estate_lead_agency'), 'priority': '0.7'},
        {'loc': reverse('google_ads_agency_real_estate'), 'priority': '0.7'},
        {'loc': reverse('ecommerce-website-development-dubai'), 'priority': '0.7'},
        {'loc': reverse('social_media_marketing_agency_dubai'), 'priority': '0.7'},
        {'loc': reverse('real_estate_agency_abudhabi'), 'priority': '0.7'},
        {'loc': reverse('real_estate_agency_ajman'), 'priority': '0.7'},
        {'loc': reverse('real_estate_agency_sharjah'), 'priority': '0.7'},
        {'loc': reverse('digital_marketing_umm_al_quwain'), 'priority': '0.7'},
        {'loc': reverse('digital_marketing_ras_al_khaimah'), 'priority': '0.7'},
        {'loc': reverse('meta_ads_agency_dubai'), 'priority': '0.7'},
        {'loc': reverse('tiktok_advertising_agency_dubai'), 'priority': '0.7'},
    ]

    # Fetch dynamic pages from the database
    blogs = Blog.objects.filter(created_at__lte=timezone.now())
    news = News.objects.filter(is_published=True, published_date__lte=timezone.now())

    # Build the XML structure
    xml_content = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml_content += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'

    # Add static pages
    for page in static_pages:
        xml_content += "  <url>\n"
        xml_content += f"    <loc>{base_url}{page['loc']}</loc>\n"
        xml_content += f"    <priority>{page['priority']}</priority>\n"
        xml_content += "  </url>\n"

    # Add dynamic blog pages
    for blog in blogs:
        xml_content += "  <url>\n"
        xml_content += f"    <loc>{base_url}{blog.get_absolute_url()}</loc>\n"
        xml_content += "    <priority>1.0</priority>\n"
        xml_content += "  </url>\n"

    # Add dynamic news pages
    for article in news:
        xml_content += "  <url>\n"
        xml_content += f"    <loc>{base_url}{reverse('news_detail', kwargs={'slug': article.slug})}</loc>\n"
        xml_content += "    <priority>1.0</priority>\n"
        xml_content += "  </url>\n"

    # Close the XML structure
    xml_content += '</urlset>'

    return HttpResponse(xml_content, content_type='application/xml')

# Labels for the enquiry email, in place of the form's field names
_LEAD_LABELS = {"PhoneNumber": "Phone", "company": "Company", "service": "Service"}


def _lead_rows(payload):
    return [(_LEAD_LABELS.get(key, key), str(value).strip())
            for key, value in payload.items() if key != "subject" and value]


def _lead_html(payload):
    """The enquiry as a two-column table. Inline styles only, which is what Gmail keeps.
    Everything typed by the visitor is escaped."""
    cells = []
    for label, value in _lead_rows(payload):
        shown = escape(value).replace("\r\n", "\n").replace("\n", "<br>")
        link = ""
        if label == "Email":
            link = "mailto:" + value
        elif label == "Phone":
            link = "tel:" + re.sub(r"[^\d+]", "", value)
        elif value.lower().startswith(("http://", "https://")) and " " not in value:
            link = value
        if link:
            shown = f'<a href="{escape(link)}" style="color:#8a5a00;text-decoration:underline;">{shown}</a>'
        cells.append(
            '<tr>'
            '<td width="130" valign="top" style="width:130px;padding:11px 12px 11px 0;border-bottom:1px solid #eeeeee;'
            f'font-size:13px;line-height:20px;color:#6b7280;font-weight:bold;">{escape(label)}</td>'
            '<td valign="top" style="padding:11px 0;border-bottom:1px solid #eeeeee;'
            f'font-size:14px;line-height:20px;color:#111827;word-break:break-word;">{shown}</td>'
            '</tr>')
    return (
        '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f4f4f5;">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">'
        '<tr><td align="center" style="padding:24px 12px;">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        'style="max-width:600px;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;'
        'font-family:Arial,Helvetica,sans-serif;text-align:left;">'
        '<tr><td style="padding:20px 24px;border-bottom:3px solid #FAB206;">'
        '<div style="font-size:18px;line-height:24px;font-weight:bold;color:#111827;">New website enquiry</div>'
        f'<div style="font-size:13px;line-height:20px;color:#6b7280;">{escape(payload["subject"])}</div></td></tr>'
        '<tr><td style="padding:8px 24px 20px;">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'
        + "".join(cells) +
        '</table></td></tr></table></td></tr></table></body></html>')


def _send_via_brevo(subject, body, reply_to, html):
    """Send the enquiry to sales through Brevo's email API. True if Brevo accepted it."""
    if not settings.BREVO_API_KEY:
        logger.warning("BREVO_API_KEY is not set")
        return False
    message = {
        "sender": {"name": "Delemon Website", "email": parseaddr(settings.BREVO_SENDER_EMAIL or "")[1]},
        "to": [{"email": settings.CONTACT_RECIPIENT_EMAIL}],
        "subject": subject,
        "textContent": body,
        "htmlContent": html,
    }
    if reply_to:
        message["replyTo"] = {"email": reply_to}
    try:
        response = requests.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={"api-key": settings.BREVO_API_KEY},
            json=message,
            timeout=15,
        )
    except requests.exceptions.RequestException as exc:
        logger.warning("Brevo unreachable: %s", exc)
        return False
    if response.ok:
        return True
    logger.warning("Brevo refused the enquiry: %s %s", response.status_code, response.text[:300])
    return False


def _send_lead_email(payload, reply_to):
    """Email the enquiry to sales. Brevo first, the site's own SMTP account if that fails."""
    body = "\n".join(f"{label}: {value}" for label, value in _lead_rows(payload))
    html = _lead_html(payload)
    if _send_via_brevo(payload["subject"], body, reply_to, html):
        return True

    try:
        email = EmailMultiAlternatives(
            subject=payload["subject"],
            body=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[settings.CONTACT_RECIPIENT_EMAIL],
            reply_to=[reply_to] if reply_to else None,
        )
        email.attach_alternative(html, "text/html")
        email.send()
        return True
    except Exception:
        logger.exception("Enquiry email could not be sent; it is saved in the admin")
        return False


def _notify_lead(crm_lead_data, payload, reply_to):
    """Send a saved enquiry to the CRM and to sales by email."""
    if crm_lead_data:
        try:
            response = requests.post(
                "https://x-opperp.com/api/v1/integrations/webhooks/website-lead/",
                json=crm_lead_data,
                timeout=15,
            )
            if not response.ok:
                logger.warning("CRM webhook refused the lead: %s %s", response.status_code, response.text[:300])
        except requests.exceptions.RequestException as exc:
            logger.warning("CRM webhook failed: %s", exc)
    _send_lead_email(payload, reply_to)


@require_POST
def contact_submit(request):

    def field(*keys, limit=None):
        for key in keys:
            value = (request.POST.get(key) or "").strip()
            if value:
                return value[:limit] if limit else value
        return ""

    # Lengths follow the ContactRequest columns so long input can't break the insert
    name = field("Name", "name", limit=255)
    email = field("Email", "email", limit=254)
    phone = field("PhoneNumber", "phone", "phonenumber", limit=40)
    company = field("company", limit=255)
    role = field("role", limit=100)  # job applications
    service = field("role", "service", "Enquiry", "Message", limit=100)

    # Optional details sent by the forms; forwarded to the CRM and email, not stored
    message = "\n".join(filter(None, (field("message", limit=3000), field("text", limit=3000))))
    budget = field("budget", limit=100)
    timeline = field("timeline", limit=100)
    business_type = field("business_type", limit=100)
    area = field("area", limit=100)
    source = field("source", "from_name", limit=100)
    page = field("page", limit=300)
    if page.startswith("/"):  # the forms send only the path; "/" is the home page
        page = "https://www.delemontechnology.com" + page
    cv_link = field("file", limit=500)
    subject = " ".join(field("subject", limit=150).split()) or "Contact Request From Delemon Website"

    short_texts = [v for v in (company, service, budget, timeline, business_type, area, source) if v]
    try:
        phone = antispam.check_submission(
            request, name=name, email=email, phone=phone, short_texts=short_texts, message=message
        )
        if cv_link and not re.match(r"^https?://\S+\.\S+$", cv_link):
            raise antispam.Rejected("Please paste a link to your CV, starting with https://")
    except antispam.Rejected as exc:
        return JsonResponse({"success": False, "error": exc.message}, status=exc.status)

    details = [
        (label, value)
        for label, value in (
            ("Business type", business_type),
            ("Area", area),
            ("Budget", budget),
            ("Timeline", timeline),
            ("CV link", cv_link),
            ("Message", message),
            ("Form", source),
            ("Page", page),
        )
        if value
    ]

    try:
        ContactRequest.objects.create(
            name=name, email=email, mobile=phone[:20], company=company, service=service,
        )
    except Exception:
        logger.exception("Could not save an enquiry")
        return JsonResponse(
            {"success": False, "error": "Something went wrong. Please message us on WhatsApp."}, status=500
        )

    # The enquiry is saved. Nothing below may turn the visitor's success into an error.
    try:
        antispam.record_success(request, email=email, phone=phone, message=message, short_texts=short_texts)
    except Exception:
        logger.exception("Could not record the enquiry for spam limits")

    # Job applications are not sales leads, so they stay out of the CRM
    crm_lead_data = None
    if not role:
        first_name, _, last_name = name.partition(" ")
        crm_lead_data = {
            "api_token": settings.OPPER_API_TOKEN,
            "first_name": first_name,
            "last_name": last_name,
            "email": email,
            "phone": phone,
            "message": "\n".join(
                [f"Service: {service}", f"Company: {company}"] + [f"{k}: {v}" for k, v in details]
            ),
        }

    payload = {"subject": subject, "Name": name, "Email": email, "PhoneNumber": phone,
               "company": company, "service": service}
    payload.update({label: value for label, value in details})

    # The CRM and mail servers can take longer than the web server allows a request,
    # so they are contacted after the visitor has had a reply.
    threading.Thread(target=_notify_lead, args=(crm_lead_data, payload, email)).start()

    return JsonResponse({
        "success": True,
        "message": "Thank you for contacting us. Our team will get back to you shortly."
    })

"""
Website audit tool: page view + JSON endpoint.

Install:  pip install requests beautifulsoup4
Add these functions to your views.py (or import them from this file).
"""
import ipaddress
import json
import re
import socket
import time
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup
from django.core.cache import cache
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.http import require_POST

TIMEOUT = 8                    # seconds per request
MAX_BYTES = 2 * 1024 * 1024    # read at most 2 MB of HTML
MAX_REDIRECTS = 4
RATE_LIMIT = 10                # audits per IP per window
RATE_WINDOW = 60 * 60          # 1 hour
USER_AGENT = "DelemonAuditBot/1.0 (+https://www.delemontechnology.com)"


class AuditError(Exception):
    pass


# --------------------------------------------------------------------------
# Safe fetching (blocks requests to private / internal addresses: SSRF)
# --------------------------------------------------------------------------
def _normalise_url(raw):
    raw = (raw or "").strip()
    if not raw or len(raw) > 300:
        raise AuditError("Please enter a valid website address.")
    if not re.match(r"^https?://", raw, re.I):
        raw = "https://" + raw
    p = urlparse(raw)
    if p.scheme not in ("http", "https") or not p.hostname or "." not in p.hostname:
        raise AuditError("Please enter a valid website address, for example yourwebsite.com.")
    if p.username or p.password:
        raise AuditError("Please enter the address without a username or password.")
    if p.port not in (None, 80, 443):
        raise AuditError("Only standard web ports (80 and 443) are supported.")
    return raw


def _is_public_host(host):
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        return False
    if not infos:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:
            return False
    return True


def _safe_get(url, max_bytes=MAX_BYTES):
    """GET with manual redirect handling; every hop must resolve to a public IP."""
    start = time.monotonic()
    for _ in range(MAX_REDIRECTS + 1):
        host = urlparse(url).hostname
        if not host or not _is_public_host(host):
            raise AuditError("We could not reach that website. Please check the address.")
        try:
            resp = requests.get(
                url,
                headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml,*/*;q=0.8"},
                timeout=TIMEOUT,
                allow_redirects=False,
                stream=True,
            )
        except requests.exceptions.SSLError:
            raise AuditError("The website’s SSL certificate is invalid or expired.")
        except requests.exceptions.RequestException:
            raise AuditError("We could not reach that website. Please check the address.")

        if resp.status_code in (301, 302, 303, 307, 308):
            location = resp.headers.get("Location")
            resp.close()
            if not location:
                raise AuditError("The website redirected without a destination.")
            url = urljoin(url, location)
            if urlparse(url).scheme not in ("http", "https"):
                raise AuditError("The website redirected to an unsupported address.")
            continue

        body = b""
        try:
            for chunk in resp.iter_content(65536):
                body += chunk
                if len(body) >= max_bytes:
                    break
        except requests.exceptions.RequestException:
            pass
        finally:
            resp.close()
        return resp, body[:max_bytes], time.monotonic() - start, url
    raise AuditError("The website redirects too many times.")


def _fetch_page(url, user_typed_scheme):
    """Fetch the page; if the visitor typed no scheme and HTTPS fails, try plain HTTP."""
    try:
        return _safe_get(url)
    except AuditError:
        if user_typed_scheme:
            raise
        try:
            return _safe_get("http://" + url[len("https://"):])
        except AuditError:
            pass
        raise


def _exists(url, looks_like):
    """True only if the URL returns 200 *and* the body is really that file (many sites
    answer every unknown path with a 200 HTML page)."""
    try:
        resp, body, _, _ = _safe_get(url, max_bytes=100_000)
    except AuditError:
        return False, b""
    if resp.status_code != 200:
        return False, b""
    head = body[:2048].lstrip().lower()
    if head.startswith((b"<!doctype html", b"<html")) or (b"<html" in head and b"<urlset" not in body[:4096].lower()):
        return False, b""
    return bool(looks_like(body)), body


# --------------------------------------------------------------------------
# Checks
# --------------------------------------------------------------------------
def _short(text, n=90):
    text = " ".join((text or "").split())
    return text if len(text) <= n else text[: n - 1] + "…"


def _run_checks(final_url, resp, body, elapsed):
    soup = BeautifulSoup(body, "html.parser")
    html_text = body.decode(resp.encoding or "utf-8", errors="ignore")
    parsed = urlparse(final_url)
    origin = f"{parsed.scheme}://{parsed.netloc}"

    cats = {}
    order = ["On-page SEO", "Technical SEO", "Speed", "Mobile and security", "Tracking", "Sharing and schema"]
    for name in order:
        cats[name] = []

    def add(cat, label, status, detail, weight=1):
        cats[cat].append({"label": label, "status": status, "detail": detail, "weight": weight})

    # ---- On-page SEO
    title_tag = (soup.head.find("title") if soup.head else None) or soup.find("title")
    title = " ".join(title_tag.get_text(" ", strip=True).split()) if title_tag else ""
    if not title:
        add("On-page SEO", "Page title", "fail", "No title tag found. Add a clear title with your main keyword.", 3)
    elif 30 <= len(title) <= 60:
        add("On-page SEO", "Page title", "pass", f"{len(title)} characters: “{_short(title)}”", 3)
    else:
        add("On-page SEO", "Page title", "warn", f"{len(title)} characters. Aim for 30 to 60 so it is not cut off in search results.", 3)

    md = soup.find("meta", attrs={"name": re.compile("^description$", re.I)})
    desc = (md.get("content") or "").strip() if md else ""
    if not desc:
        add("On-page SEO", "Meta description", "fail", "No meta description found. Write a 70 to 160 character summary of the page.", 3)
    elif 70 <= len(desc) <= 160:
        add("On-page SEO", "Meta description", "pass", f"{len(desc)} characters.", 3)
    else:
        add("On-page SEO", "Meta description", "warn", f"{len(desc)} characters. Aim for 70 to 160.", 3)

    h1s = soup.find_all("h1")
    if not h1s:
        add("On-page SEO", "Main heading (H1)", "fail", "No H1 found. Each page should have one clear main heading.", 2)
    elif len(h1s) == 1:
        add("On-page SEO", "Main heading (H1)", "pass", f"“{_short(h1s[0].get_text(' ', strip=True), 70)}”", 2)
    else:
        add("On-page SEO", "Main heading (H1)", "warn", f"{len(h1s)} H1 headings found. Use one per page.", 2)

    imgs = soup.find_all("img")
    if not imgs:
        add("On-page SEO", "Image alt text", "pass", "No images found on this page.", 2)
    else:
        missing = sum(1 for i in imgs if not i.has_attr("alt"))
        decorative = sum(1 for i in imgs if i.has_attr("alt") and not i["alt"].strip())
        ratio = (len(imgs) - missing) / len(imgs)
        if missing:
            detail = (f"{missing} of {len(imgs)} images {'has' if missing == 1 else 'have'} no alt attribute. "
                      "Describe each image so Google and screen readers understand it.")
        else:
            detail = f"All {len(imgs)} images have an alt attribute"
            detail += f" ({decorative} marked as decorative)." if decorative else "."
        add("On-page SEO", "Image alt text", "pass" if not missing else "warn" if ratio >= .6 else "fail", detail, 2)

    # ---- Technical SEO
    robots_meta = soup.find("meta", attrs={"name": re.compile("^robots$", re.I)})
    robots_val = (robots_meta.get("content") or "").lower() if robots_meta else ""
    x_robots = resp.headers.get("X-Robots-Tag", "").lower()
    if any(w in v for v in (robots_val, x_robots) for w in ("noindex", "none")):
        add("Technical SEO", "Search engine access", "fail", "This page is set to noindex, so search engines will not list it.", 3)
    else:
        add("Technical SEO", "Search engine access", "pass", "The page can be indexed.", 3)

    canonical = soup.find("link", rel=lambda v: v and "canonical" in v)
    add("Technical SEO", "Canonical tag", "pass" if canonical and canonical.get("href") else "warn",
        "Canonical tag found." if canonical and canonical.get("href") else "No canonical tag. Add one to avoid duplicate page issues.", 1)

    html_tag = soup.find("html")
    lang = (html_tag.get("lang") or "").strip() if html_tag else ""
    add("Technical SEO", "Page language", "pass" if lang else "warn",
        f"Language set to “{_short(lang, 12)}”." if lang else "No lang attribute on the html tag.", 1)

    robots_ok, robots_body = _exists(origin + "/robots.txt",
                                     lambda b: re.search(rb"(?im)^\s*(user-agent|disallow|allow|sitemap)\s*:", b))
    add("Technical SEO", "robots.txt", "pass" if robots_ok else "warn",
        "robots.txt found." if robots_ok else "No robots.txt found at the root of your site.", 1)

    sitemap_ok = bool(robots_ok and b"sitemap:" in robots_body.lower())
    if not sitemap_ok:
        sitemap_ok, _ = _exists(origin + "/sitemap.xml",
                                lambda b: b"<urlset" in b.lower() or b"<sitemapindex" in b.lower())
    add("Technical SEO", "XML sitemap", "pass" if sitemap_ok else "fail",
        "Sitemap found." if sitemap_ok else "No sitemap found. A sitemap helps Google discover all your pages.", 2)

    # ---- Speed (time until the server starts answering for the final page, redirects excluded)
    ttfb = resp.elapsed.total_seconds() if getattr(resp, "elapsed", None) else elapsed
    if ttfb < 0.8:
        add("Speed", "Server response", "pass", f"Server responded in {ttfb:.2f} seconds.", 3)
    elif ttfb < 1.8:
        add("Speed", "Server response", "warn", f"Server responded in {ttfb:.2f} seconds. Aim for under 0.8 seconds.", 3)
    else:
        add("Speed", "Server response", "fail", f"Server responded in {ttfb:.2f} seconds. This is slow and will cost you visitors.", 3)

    kb = len(body) / 1024
    size_txt = f"{kb:,.0f} KB of HTML" + (" (truncated at 2 MB)" if len(body) >= MAX_BYTES else "") + "."
    add("Speed", "HTML size", "pass" if kb < 200 else "warn" if kb < 500 else "fail", size_txt, 1)

    enc = resp.headers.get("Content-Encoding", "").lower()
    add("Speed", "Compression", "pass" if ("gzip" in enc or "br" in enc or "zstd" in enc) else "warn",
        f"Compression enabled ({enc})." if enc else "No gzip or Brotli compression. Turn it on to shrink pages.", 1)

    # ---- Mobile and security
    viewport = soup.find("meta", attrs={"name": re.compile("^viewport$", re.I)})
    add("Mobile and security", "Mobile viewport", "pass" if viewport else "fail",
        "Viewport tag found." if viewport else "No viewport tag. The page may not display properly on phones.", 3)

    https = parsed.scheme == "https"
    add("Mobile and security", "HTTPS", "pass" if https else "fail",
        "The site loads securely over HTTPS." if https else "The site loads over plain HTTP. Install an SSL certificate and redirect to HTTPS.", 3)

    add("Mobile and security", "HSTS header", "pass" if resp.headers.get("Strict-Transport-Security") else "warn",
        "HSTS is enabled." if resp.headers.get("Strict-Transport-Security") else "No Strict-Transport-Security header. It tells browsers to always use HTTPS.", 1)

    # ---- Tracking
    has_ga = any(s in html_text for s in ("googletagmanager.com", "google-analytics.com", "gtag("))
    add("Tracking", "Google Analytics or Tag Manager", "pass" if has_ga else "warn",
        "Google tracking code found." if has_ga else "No Google Analytics or Tag Manager found. You cannot measure visitors or leads.", 2)

    has_gtm = "googletagmanager.com/gtm.js" in html_text or "GTM-" in html_text
    has_pixel = "connect.facebook.net" in html_text or "fbq(" in html_text
    if has_pixel:
        add("Tracking", "Meta Pixel", "pass", "Meta Pixel found.", 2)
    elif has_gtm:
        add("Tracking", "Meta Pixel", "warn", "No Meta Pixel in the page code. If it is set up inside Google Tag Manager, you can ignore this.", 2)
    else:
        add("Tracking", "Meta Pixel", "warn", "No Meta Pixel found. You need it to track and retarget leads from Meta ads.", 2)

    # ---- Sharing and schema
    def _og(prop):
        m = soup.find("meta", attrs={"property": prop}) or soup.find("meta", attrs={"name": prop})
        return m if m and (m.get("content") or "").strip() else None
    og_title, og_image = _og("og:title"), _og("og:image")
    if og_title and og_image:
        add("Sharing and schema", "Open Graph tags", "pass", "Title and image set for link previews.", 1)
    elif og_title or og_image:
        add("Sharing and schema", "Open Graph tags", "warn", f"{'og:image' if og_title else 'og:title'} is missing. Add it so shared links show a proper preview.", 1)
    else:
        add("Sharing and schema", "Open Graph tags", "fail", "No Open Graph tags. Shared links will look plain on WhatsApp and social media.", 1)

    ld_ok = False
    for s in soup.find_all("script", type=lambda t: t and t.strip().lower() == "application/ld+json"):
        try:
            json.loads(s.string or "")
            ld_ok = True
            break
        except (ValueError, TypeError):
            continue
    add("Sharing and schema", "Structured data", "pass" if ld_ok else "warn",
        "Valid JSON-LD structured data found." if ld_ok else "No structured data found. Schema can help your pages stand out in search.", 1)

    return order, cats


def _score(checks):
    pts = {"pass": 1.0, "warn": 0.5, "fail": 0.0}
    total = sum(c["weight"] for c in checks) or 1
    return round(sum(pts[c["status"]] * c["weight"] for c in checks) / total * 100)


def _grade(score):
    if score >= 85:
        return "Strong foundation"
    if score >= 70:
        return "Good start, a few fixes needed"
    if score >= 50:
        return "Needs work in several areas"
    return "Serious issues to fix"


# --------------------------------------------------------------------------
# Views
# --------------------------------------------------------------------------
def website_audit(request):
    return render(request, "main/website_audit.html")


@require_POST
def website_audit_run(request):
    key = f"website_audit:{antispam.client_ip(request)}"
    cache.add(key, 0, RATE_WINDOW)
    try:
        used = cache.incr(key)
    except ValueError:
        used = 1
    if used > RATE_LIMIT:
        return JsonResponse({"error": "You have run several audits already. Please try again in an hour or contact us for a full audit."}, status=429)

    try:
        raw = (request.POST.get("url") or "").strip()
        url = _normalise_url(raw)
        resp, body, elapsed, final_url = _fetch_page(url, bool(re.match(r"^https?://", raw, re.I)))
        ctype = resp.headers.get("Content-Type", "").lower()
        if resp.status_code >= 400:
            raise AuditError(f"The website returned an error (HTTP {resp.status_code}).")
        if "html" not in ctype and b"<html" not in body[:2048].lower():
            raise AuditError("That address does not look like a web page.")
        order, cats = _run_checks(final_url, resp, body, elapsed)
    except AuditError as exc:
        return JsonResponse({"error": str(exc)}, status=400)
    except Exception:
        return JsonResponse({"error": "We could not audit that website. Please try again."}, status=500)

    all_checks = [c for name in order for c in cats[name]]
    score = _score(all_checks)
    counts = {k: sum(1 for c in all_checks if c["status"] == k) for k in ("pass", "warn", "fail")}
    categories = [
        {
            "name": name,
            "score": _score(cats[name]),
            "checks": [{"label": c["label"], "status": c["status"], "detail": c["detail"]} for c in cats[name]],
        }
        for name in order
    ]
    return JsonResponse({
        "url": final_url,
        "score": score,
        "grade": _grade(score),
        "counts": counts,
        "load_time": f"{elapsed:.2f}",
        "categories": categories,
    })


def whatsapp_marketing(request):
    return render(request, 'main/whatsapp_marketing.html')


def social_media_automation(request):
    return render(request, 'main/social_media_automation.html')


def ai_video_editing(request):
    return render(request, 'main/ai_video_editing.html')


def industries(request):
    return render(request, 'main/industries.html')


def ai_marketing_automation(request):
    return render(request, 'main/ai_marketing_automation.html')


def whatsapp_automation(request):
    return render(request, 'main/whatsapp_automation.html')


def ai_automation(request):
    # Shows the screen recording once static/video/ai-automation-demo.mp4 exists; an illustration until then.
    from django.contrib.staticfiles import finders
    return render(request, 'main/ai_automation.html', {'demo_video': bool(finders.find('video/ai-automation-demo.mp4'))})


def ai_search(request):
    return render(request, 'main/ai_search.html')


def ai_development(request):
    return render(request, 'main/ai_development.html')


def xopp_platform(request):
    return render(request, 'main/xopp.html')
