from django.urls import path
from .import views
from django.views.generic import RedirectView


urlpatterns = [
    path('base', RedirectView.as_view(pattern_name='home', permanent=True), name='base'),
    path('', views.home, name='home'),
    path('robots.txt', views.robots_txt, name='robots_txt'),
    
    path('homenew', RedirectView.as_view(pattern_name='home', permanent=True), name='homenew'),
    path('lead_generation', views.lead_generation, name='lead_generation'),
    path('landingservice', RedirectView.as_view(pattern_name='services', permanent=True), name='landingservice'),
    path('privacy-policy-digital-services', views.privacy, name='privacy'),
    path('terms-and-conditions-digital-marketing', views.terms, name='terms'),
    path('contact-digital-experts', views.contact, name='contact'),
    path('about-digital-technology', views.about, name='about'),
    path('digital-marketing-and-advertising-services', views.digital, name='digital'),
    path('web-development-and-design-solutions', views.web, name='web'),
    path('full-digital-services', views.services, name='services'),
    path('mobile-app-development-services', views.mobile, name='mobile'),    
    path('ios-app-development-services', views.iphone, name='ios'),
    path('android-app-development-services', views.android, name='android'),
    path('flutter-app-development-services', views.flutter, name='flutter'),    
    path('ecommerce-development-solutions', views.ecommerce, name='ecommerce'),
    path('ui-ux-design-for-better-experience', views.uiux, name='uiux'),
    path('animation-design-and-services', views.animation, name='animation'),
    path('clinical', views.clinical, name='clinical'),
    path('product-design',views.product_design,name='product_design'),
    path('print-design',views.print_design,name='print_design'),
    path('graphic-design',views.graphic_design,name='graphic'),    
    path('digital-project-portfolio', views.projects, name='projects'),
    path('luxury-acres-digital-project', views.luxuryacres, name='luxuryacres'),
    path('chrono-corp-innovative-solutions', views.chronocorp, name='chronocorp'),
    path('ppc-advertising-management-services', views.ppc, name='ppc'),
    path('pps-production-services', views.pps, name='pps'),
    path('seo-optimization-and-services', views.seo, name='seo'),
    path('sem-marketing-and-services', views.sem, name='sem'),
    path('digital-career-opportunities', views.careers, name='careers'),
    path('our-expert-digital-team', views.team, name='team'),
    path('who-we-are-digital-experts', views.whoweare, name='whoweare'),
    path('content-marketing-strategy-services', views.content, name='content'),
    path('social-media-marketing-strategies', views.social, name='social'),
    path('real-estate-digital-listings', views.realestate, name='realestate'),
    
    path('blog/<slug:slug>/', views.blog_detail, name='blog_detail'),
    # path('teams', views.teams, name='teams'),
    path('news/', views.news_list, name='news_list'),
    path('news/<slug:slug>/', views.news_detail, name='news_detail'),
    path('sitemap.xml', views.sitemap, name='sitemap'),
    path('contact-submit/',views.contact_submit,name="contact_submit"),
    
    # ------------- REDIRECTED VIEWS----------------- #
    path('advertising-and-media-buying', RedirectView.as_view(url='/advertising-for-better-experience', permanent=True), name='advertising_and_media_buying_redirect'),
    path('advertising-for-better-experience', views.advertising, name='advertising'),  
    
    path('angular-development', RedirectView.as_view(url='/angular-development-solutions', permanent=True), name='angular_development_redirect'),
    path('angular-development-solutions', views.angular, name='angular'),
    
    path('blockchain-development', RedirectView.as_view(url='/blockchain-development-solutions', permanent=True), name='blockchain_development_redirect'),
    path('blockchain-development-solutions', views.blockchain, name='blockchain'),
    
    path('branding-and-identity', RedirectView.as_view(url='/branding-for-better-experience', permanent=True), name='branding_and_identity_redirect'),
    path('branding-for-better-experience', views.branding, name='branding'),
    
    path('custom-software-development', RedirectView.as_view(url='/customeweb-development-solutions', permanent=True), name='custom_software_development_redirect'),
    path('customeweb-development-solutions', views.customeweb, name='customeweb'),
    
    path('digital-design-services', RedirectView.as_view(url='/digital-design', permanent=True), name='digital_design_services_redirect'),
    path('digital-design', views.digital_design, name='digital_design'),
    
    path('dotnet-development', RedirectView.as_view(url='/dotnet-development-solutions', permanent=True), name='dotnet_development_redirect'),
    path('dotnet-development-solutions', views.dotnet, name='dotnet'),
    
    path('email-marketing', RedirectView.as_view(url='/email-marketing-services', permanent=True), name='email_marketing_redirect'),
    path('email-marketing-services', views.email, name='email'),
    
    path('influencer-marketing', RedirectView.as_view(url='/influencer-marketing-services', permanent=True), name='influencer_marketing_redirect'),
    path('influencer-marketing-services', views.influencer, name='influencer'),
    
    path('java-development', RedirectView.as_view(url='/java-development-solutions', permanent=True), name='java_development_redirect'),
    path('java-development-solutions', views.java, name='java'),

    path('logo-design-services', RedirectView.as_view(url='/logo-design', permanent=True), name='logo_design_services_redirect'),
    path('logo-design', views.logo_design, name='logo_design'),
    
    path('magento-development-services', RedirectView.as_view(url='/magento-development-solutions', permanent=True), name='magento_development_services_redirect'),
    path('magento-development-solutions', views.magento, name='magento'),
    
    path('market-research', RedirectView.as_view(url='/research-marketing-services', permanent=True), name='market_research_redirect'),
    path('research-marketing-services', views.research, name='research'),
    
    path('nodejs-development', RedirectView.as_view(url='/nodejs-development-solutions', permanent=True), name='nodejs_development_redirect'),
    path('nodejs-development-solutions', views.nodejs, name='nodejs'),
    
    path('php-development', RedirectView.as_view(url='/php-development-solutions', permanent=True), name='php_development_redirect'),
    path('php-development-solutions', views.php, name='php'),

    path('python-development', RedirectView.as_view(url='/python-development-solutions', permanent=True), name='python_development_redirect'),
    path('python-development-solutions', views.python, name='python'),
    
    path('react-development', RedirectView.as_view(url='/react-development-solutions', permanent=True), name='react_redirect'),
    path('react-development-solutions', views.react, name='react'),
    
    path('shopify-development-services', RedirectView.as_view(url='/shopify-development-solutions', permanent=True), name='shopify_redirect'),
    path('shopify-development-solutions', views.shopify, name='shopify'),
    
    path('software-testing-qa', RedirectView.as_view(url='/softwaretesting-development-solutions', permanent=True), name='softwaretesting_redirect'),
    path('softwaretesting-development-solutions', views.softwaretesting, name='softwaretesting'),
    
    path('woocommerce-development-services', RedirectView.as_view(url='/woocommerce-development-solutions', permanent=True), name='woocommerce_redirect'),
    path('woocommerce-development-solutions', views.woocommerce, name='woocommerce'),
    
    path('wordpress-development-services', RedirectView.as_view(url='/wordpress-development-solutions', permanent=True), name='wordpress_redirect'),
    path('wordpress-development-solutions', views.wordpress, name='wordpress'),
    path('blog/', RedirectView.as_view(url='/technology-blog/', permanent=True), name='blog_redirect'),
    path('technology-blog/', views.blog, name='blog'),
    path('chatgpt-ads-for-real-estate-agency-uae/', views.chatgpt, name='chatgpt'),
    path('dubai-real-estate-digital-marketing-agency/', views.marketing, name='marketing'),
    path('real-estate-seo-service-uae/', views.realestate_seo, name='real-estate-seo-service-uae'),
    path('real-estate-social-media-marketing-uae', views.realestate_marketing, name='real-estate-social-media-marketing-uae'),
    path('google-ads-for-dubai-real-estate/', views.googleads, name='googleads'),
    path('real-estate-lead-generation-agency-dubai/', views.real_estate_lead_agency, name='real_estate_lead_agency'),
    path('google-ads-agency-for-real-estate-dubai/', views.google_ads_agency_real_estate, name='google_ads_agency_real_estate'),
    path('ecommerce-website-development-dubai/', views.ecommerce_website_development_dubai, name='ecommerce-website-development-dubai'),
    path('social-media-marketing-agency-dubai/', views.social_media_marketing_agency_dubai, name='social_media_marketing_agency_dubai'),
    path('real-estate-marketing-agency-abudhabi/', views.real_estate_agency_abudhabi, name='real_estate_agency_abudhabi'),
    path('real-estate-marketing-agency-ajman/', views.real_estate_agency_ajman, name='real_estate_agency_ajman'),
    path('real-estate-marketing-agency-sharjah/', views.real_estate_agency_sharjah, name='real_estate_agency_sharjah'),
    path('best-real-estate-agency-in-sharjah/', RedirectView.as_view(pattern_name='real_estate_agency_sharjah', permanent=True)),
    path('digital-marketing-agency-in-umm-al-quwain/', views.digital_marketing_umm_al_quwain, name='digital_marketing_umm_al_quwain'),
    path('digital-marketing-agency-in-ras-al-khaimah/', views.digital_marketing_ras_al_khaimah, name='digital_marketing_ras_al_khaimah'),
    path('off-plan-campaigns-dubai/', views.offplan_campaigns, name='offplan_campaigns'),
    path("areas-we-market/", views.areas_we_market, name="areas_we_market"),
    path("website-audit/", views.website_audit, name="website_audit"),
    path("website-audit/run/", views.website_audit_run, name="website_audit_run"),
    path("crm-lead-response/", views.crm_lead, name="crm_lead_response"),
    path("ai-automation-agency-dubai/", views.ai_automation, name="ai_automation"),
    path("whatsapp-automation-agency-dubai/", views.whatsapp_automation, name="whatsapp_automation"),
    path("industries/", views.industries, name="industries"),
    path("ai-video-editing-automation-dubai/", views.ai_video_editing, name="ai_video_editing"),
    path("social-media-automation-uae/", views.social_media_automation, name="social_media_automation"),
    path("whatsapp-marketing-agency-dubai/", views.whatsapp_marketing, name="whatsapp_marketing"),
    path("ai-marketing-automation-dubai/", views.ai_marketing_automation, name="ai_marketing_automation"),
    path("ai-search-optimization-geo-aeo-dubai/", views.ai_search, name="ai_search"),
    path("ai-development-company-dubai/", views.ai_development, name="ai_development"),
    path("x-opp-ai-autonomy-platform/", views.xopp_platform, name="xopp_platform"),
    path("marketing-agency-for-restaurants-dubai/", views.restaurant_marketing, name="restaurant_marketing"),
    path("yacht-marketing-agency-dubai/", views.yacht_marketing, name="yacht_marketing"),
    path("healthcare-marketing-agency-dubai/", views.healthcare_marketing, name="healthcare_marketing"),
    path("professional-services-marketing-dubai/", views.professional_services, name="professional_services"),
    path("digital-marketing-for-manufacturing-companies-dubai/", views.manufacturing_marketing, name="manufacturing_marketing"),
    path("fmcg-digital-marketing-agency-dubai/", views.fmcg_marketing, name="fmcg_marketing"),
    path("holiday-homes-marketing-dubai/", views.holiday_homes, name="holiday_homes"),
    path("renovation-interior-decor-dubai/", views.renovation_interior, name="renovation_interior"),
    path("meta-ads-agency-dubai/", views.meta_ads_agency_dubai, name="meta_ads_agency_dubai"),
    path("tiktok-advertising-agency-dubai/", views.tiktok_advertising_agency_dubai,
         name="tiktok_advertising_agency_dubai"),

]

