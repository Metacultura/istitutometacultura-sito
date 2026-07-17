<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class HomeController extends AbstractController
{
    private function getLogos(): array
    {
        return [
            [
                'img' => 'assets/img/client-logos/logo-01.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-02.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-03.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-04.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-05.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-06.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-07.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-08.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-01.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-02.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-03.svg', 
            ],
            [
                'img' => 'assets/img/client-logos/logo-04.svg', 
            ]
        ];
    }

    private function getProcess(): array
    {
        return [
            [
                'icon' => '#processIcon-01', 
                'name' => 'Step 1', 
                'title' => 'Discover',
                'desc' => 'We start by understanding your goals and challenges. Through a quick audit of your current workflows, we identify where AI can create the biggest impact.',
            ],
            [
                'icon' => '#processIcon-02', 
                'name' => 'Step 2', 
                'title' => 'Build',
                'desc' => 'Our team develops and tests AI solutions tailored to your needs. We combine data science and thoughtful UX to ensure everything runs smoothly and feels intuitive.',
            ],
            [
                'icon' => '#processIcon-03', 
                'name' => 'Step 3', 
                'title' => 'Launch & Optimize',
                'desc' => 'We help you go live with confidence. After launch, we monitor performance and make improvements so your tools stay sharp, relevant, and effective over time.',
            ]
        ];
    }

    private function getCases(): array
    {
        return [
            [
                'icon' => '#useCaseIcon-07', 
                'title' => 'Marketing Campaign Builder',
                'desc' => 'Generate on-brand copy, visuals, and audience targeting suggestions automatically, shrinking campaign planning from days to minutes.',
            ],
            [
                'icon' => '#useCaseIcon-08', 
                'title' => 'Financial Forecasting',
                'desc' => 'Predict cash-flow, flag anomalies, and model scenarios in seconds, empowering finance teams.',
            ],
            [
                'icon' => '#useCaseIcon-09', 
                'title' => 'Creative Content Generation',
                'desc' => 'Produce blogs, social posts, ad copy, and more — instantly. RiteFloow helps creators and marketers brainstorm, draft, and polish content in minutes, not hours.',
            ],
            [
                'icon' => '#useCaseIcon-10', 
                'title' => 'Customer Support Automation',
                'desc' => 'AI chatbots draft precise replies, triage tickets, and surface knowledge-base articles, and delivering in 24/7.',
            ],
            [
                'icon' => '#useCaseIcon-11', 
                'title' => 'HR Talent Acquisition',
                'desc' => 'Screen résumés, match skills, and craft personalized outreach so recruiters spend less time sorting and more time.',
            ],
            [
                'icon' => '#useCaseIcon-12', 
                'title' => 'Product Development Insights',
                'desc' => 'Mine feedback, usage data, and market trends to pinpoint winning features, predict demand, and guide roadmaps with data-driven clarity.',
            ]
        ];
    }

    private function getTestimonials(): array
    {
        return [
            [
                'img' => 'assets/img/home/testimonial/testimonial-01.jpg', 
                'name' => 'Jenifer Lawrence', 
                'title' => 'CEO & Engineer',
                'desc' => 'Riteflow has completely transformed the way we manage projects. The automation features',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-02.jpg', 
                'name' => 'David Thompson', 
                'title' => 'Marketing Director',
                'desc' => 'With real-time insights, we make faster, better decisions. Riteflow is now a core part of our daily workflow.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-03.jpg', 
                'name' => 'Sophia Martinez', 
                'title' => 'Product Manager',
                'desc' => 'Real-time analytics help us spot issues before they become problems. Riteflow keeps us proactive.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-01.jpg', 
                'name' => 'Jenifer Lawrence', 
                'title' => 'CEO & Engineer',
                'desc' => 'Riteflow has completely transformed the way we manage projects. The automation features',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-02.jpg', 
                'name' => 'David Thompson', 
                'title' => 'Marketing Director',
                'desc' => 'With real-time insights, we make faster, better decisions. Riteflow is now a core part of our daily workflow.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-03.jpg', 
                'name' => 'Sophia Martinez', 
                'title' => 'Product Manager',
                'desc' => 'Real-time analytics help us spot issues before they become problems. Riteflow keeps us proactive.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-04.jpg', 
                'name' => 'Emily Carter', 
                'title' => 'Creative Director',
                'desc' => 'Integrations are seamless. Now all our design, feedback, and task tracking live in one place.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-05.jpg', 
                'name' => 'Daniel Kim', 
                'title' => 'CTO',
                'desc' => 'The AI-powered recommendations have improved our workflow efficiency by over 40%.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-06.jpg', 
                'name' => 'Olivia Green', 
                'title' => 'Project Manager',
                'desc' => 'Finally, a platform that grows with our needs. We"ve scaled without losing control of our processes.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-04.jpg', 
                'name' => 'Emily Carter', 
                'title' => 'Creative Director',
                'desc' => 'Integrations are seamless. Now all our design, feedback, and task tracking live in one place.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-05.jpg', 
                'name' => 'Daniel Kim', 
                'title' => 'CTO',
                'desc' => 'The AI-powered recommendations have improved our workflow efficiency by over 40%.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-06.jpg', 
                'name' => 'Olivia Green', 
                'title' => 'Project Manager',
                'desc' => 'Finally, a platform that grows with our needs. We"ve scaled without losing control of our processes.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-07.jpg', 
                'name' => 'Chloe Davis', 
                'title' => 'HR Coordinator',
                'desc' => 'Integrations are seamless. Now all our design, feedback, and task tracking live in one place.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-08.jpg', 
                'name' => 'Ryan Mitchell', 
                'title' => 'Data Analyst',
                'desc' => 'The dashboards are so clear and customizable—it"s easy to present insights to leadership.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-09.jpg', 
                'name' => 'Grace Nguyen', 
                'title' => 'Customer Success Manager',
                'desc' => 'Lead tracking is now effortless. Our close rate has improved significantly since using Riteflow.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-07.jpg', 
                'name' => 'Chloe Davis', 
                'title' => 'HR Coordinator',
                'desc' => 'Integrations are seamless. Now all our design, feedback, and task tracking live in one place.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-08.jpg', 
                'name' => 'Ryan Mitchell', 
                'title' => 'Data Analyst',
                'desc' => 'The dashboards are so clear and customizable—it"s easy to present insights to leadership.',
            ],
            [
                'img' => 'assets/img/home/testimonial/testimonial-09.jpg', 
                'name' => 'Grace Nguyen', 
                'title' => 'Customer Success Manager',
                'desc' => 'Lead tracking is now effortless. Our close rate has improved significantly since using Riteflow.',
            ]
        ];
    }

    private function getIntegrations(): array
    {
        return [
            [
                'img' => 'assets/img/integration/taskpilot.svg', 
                'title' => 'TaskPilot',
                'desc' => 'AI-driven project manager that syncs tasks, deadlines, and team chat so RiteFlow automations can update status, assign owners, and surface next steps in real time.',
                'btn' => 'Productivity',
                'data' => 'productivity',
            ],
            [
                'img' => 'assets/img/integration/databridge.svg', 
                'title' => 'DataBridge',
                'desc' => 'Low-code data pipeline tool that funnels spreadsheets, databases, and APIs into RiteFlow, letting your models learn from fresh, unified data without manual uploads.',
                'btn' => 'Social',
                'data' => 'social',
            ],
            [
                'img' => 'assets/img/integration/chatsapot.svg', 
                'title' => 'ChatSupport',
                'desc' => 'Omnichannel help-desk platform where RiteFlow bots draft replies, tag sentiment, and escalate issues—all while logging every interaction for analytics.',
                'btn' => 'community',
                'data' => 'community',
            ],
            [
                'img' => 'assets/img/integration/leadboost.svg', 
                'title' => 'LeadBoost CRM',
                'desc' => 'Sales pipeline tracker that pairs with RiteFlow to score leads, predict close probability, and auto-generate personalized outreach sequences.',
                'btn' => 'Content',
                'data' => 'content',
            ],
            [
                'img' => 'assets/img/integration/visualmaker.svg', 
                'title' => 'VisualMaker',
                'desc' => 'Cloud design suite that feeds creatives and assets into RiteFlow so marketing teams can instantly produce AI-enhanced ads, banners, and social posts.',
                'btn' => 'Community',
                'data' => 'community',
            ],
            [
                'img' => 'assets/img/integration/insightplulse.svg', 
                'title' => 'InsightPulse BI',
                'desc' => 'Real-time business-intelligence dashboard that streams KPIs into RiteFlow, triggering automated forecasts, anomaly alerts, and executive summaries.',
                'btn' => 'Social',
                'data' => 'social',
            ]
        ];
    }

    private function getTeams(): array
    {
        return [
            [
                'img' => 'assets/img/about/team-01.jpg', 
                'name' => 'Alex Chen',
                'title' => 'Chief Executive Officer',
                'icon' => '#twitter',
            ],
            [
                'img' => 'assets/img/about/team-02.jpg', 
                'name' => 'Michael Lee',
                'title' => 'Head of Product',
                'icon' => '#linkedIn',
            ],
            [
                'img' => 'assets/img/about/team-03.jpg', 
                'name' => 'David Green',
                'title' => 'Senior Software Developer',
                'icon' => '#insta',
            ],
            [
                'img' => 'assets/img/about/team-04.jpg', 
                'name' => 'Sophia Rodriguez',
                'title' => 'Chief Technology Officer',
                'icon' => '#insta',
            ],
            [
                'img' => 'assets/img/about/team-05.jpg', 
                'name' => 'Priya Sharma',
                'title' => 'Lead AI Engineer',
                'icon' => '#twitter',
            ],
            [
                'img' => 'assets/img/about/team-06.jpg', 
                'name' => 'Emily Carter',
                'title' => 'UX/UI Designer',
                'icon' => '#linkedIn',
            ]
        ];
    }

    private function getResearchs(): array
    {
        return [
            [
                'img' => 'assets/img/about/research-loog-01.svg', 
                'name' => 'Flow-Predict',
                'title' => 'Predictive workflow analytics',
            ],
            [
                'img' => 'assets/img/about/research-loog-02.svg', 
                'name' => 'Semantic-Link',
                'title' => 'Unstructured data extraction',
            ],
            [
                'img' => 'assets/img/about/research-loog-03.svg', 
                'name' => 'Cognitive-Agent',
                'title' => 'Adaptive AI learning',
            ],
            [
                'img' => 'assets/img/about/research-loog-04.svg', 
                'name' => 'Ethical-AI-Audit',
                'title' => 'Bias detection & mitigation',
            ]
        ];
    }

    private function getFinancials(): array
    {
        return [
            [
                'number' => '0',
                'target' => '18',
                'symbol' => '',
                'symbol2' => '%',
                'symbol3' => '',
                'style' => '',
                'title' => 'Cost Reduction',
                'desc' => 'Average decrease in operational expenses using AI-optimized financial planning.',
            ],
            [
                'number' => '0',
                'target' => '2',
                'symbol' => '$',
                'symbol2' => 'M',
                'symbol3' => '+',
                'style' => 'text-tertiary',
                'title' => 'Projected Revenue',
                'desc' => 'AI-analyzed forecast for your next quarter based on trends and historical performance.',
            ],
            [
                'number' => '0',
                'target' => '122',
                'symbol' => '$',
                'symbol2' => '',
                'symbol3' => '+',
                'style' => 'text-tertiary',
                'title' => 'Scenarios Modeled',
                'desc' => 'Multiple custom forecasts generated instantly to support better, faster decisions.',
            ]
        ];
    }

    private function getBlogs(): array
    {
        return [
            [
                'id' => 1,
                'img' => 'assets/img/blog/blog-01.png', 
                'tag' => 'Automation',
                'title' => 'Why Responsible AI Matters More Than Ever',
                'desc' => 'The future of work is here. Learn how humans and AI can collaborate to unlock creativity, productivity, and smarter.',
            ],
            [
                'id' => 2,
                'img' => 'assets/img/blog/blog-02.png', 
                'tag' => 'Productivity',
                'title' => 'From Data to Decisions: Smater Automation',
                'desc' => 'These AI tools are changing how teams work, communication, and innovate. Find out which one can elevate business.',
            ],
            [
                'id' => 3,
                'img' => 'assets/img/blog/blog-03.png', 
                'tag' => 'AI in Business',
                'title' => 'Creative Thinking Meets Artificial Intelligence',
                'desc' => 'AI must be built with ethics and transparency. Explore why responsible development ensures fair, safe.',
            ],
            [
                'id' => 4,
                'img' => 'assets/img/blog/blog-04.png', 
                'tag' => 'Innovation',
                'title' => 'The Rise of No-Code AI Platforms in 2027',
                'desc' => 'Data alone ins"t enough - it"s the intelligence behind it that drives action. Here"s how AI truns raw data.',
            ],
            [
                'id' => 5,
                'img' => 'assets/img/blog/blog-05.png', 
                'tag' => 'AI Tolls & Apps',
                'title' => 'How AI Personalization Boosts Customer Experience',
                'desc' => 'Creativity and AI can coexist beautifully. See how intelligent tools are inspiring new art, design, and content across.',
            ],
            [
                'id' => 6,
                'img' => 'assets/img/blog/blog-06.png', 
                'tag' => 'Future of Work',
                'title' => 'Building a Future Where AI Works for Everyone',
                'desc' => 'No-code AI is making complex technology accessible to everyone. Learn how startups and creators.',
            ]
        ];
    }

    private function getFilters(): array
    {
        return [
            [
                'title' => 'All Integrations',
                'data' => '*',
                'pressed' => 'true',
                'style' => 'is-checked active',
            ],
            [
                'title' => 'Productivity',
                'data' => 'productivity',
                'pressed' => '',
                'style' => '',
            ],
            [
                'title' => 'Social',
                'data' => 'social',
                'pressed' => '',
                'style' => '',
            ],
            [
                'title' => 'Content',
                'data' => 'content',
                'pressed' => '',
                'style' => '',
            ],
            [
                'title' => 'Community',
                'data' => 'community',
                'pressed' => '',
                'style' => '',
            ]
        ];
    }

    private function getBrowseIntegrations(): array
    {
        return [
            [
                'title' => 'Project Management',
                'desc' => 'Connect with tools like Asana, ClickUp, and Trello to automate task creation, progress tracking, and smart deadline forecasting with AI.',
                'tools' => '8 Tools',
            ],
            [
                'title' => 'CRM & Sales',
                'desc' => 'Enhance platforms like HubSpot, Zoho, or Salesforce with AI-driven lead scoring, customer insights, and predictive sales forecasting.',
                'tools' => '5 Tools',
            ],
            [
                'title' => 'Marketing Automation',
                'desc' => 'Integrate with Mailchimp, ActiveCampaign, or Meta Ads to auto-generate campaign copy, segment audiences, and analyze performance faster.',
                'tools' => '17 Tools',
            ],
            [
                'title' => 'Finance & Accounting',
                'desc' => 'Plug into tools like QuickBooks, Xero, or Stripe to forecast revenue, track expenses, and uncover financial trends using real-time AI analysis.',
                'tools' => '31 Tools',
            ],
            [
                'title' => 'Support & Helpdesk',
                'desc' => 'Link platforms like Zendesk or Intercom to enable automated ticket replies, AI-generated summaries, and smarter customer response flows.',
                'tools' => '9 Tools',
            ],
            [
                'title' => 'Data & Analytics',
                'desc' => 'Sync with platforms like Google Sheets, Notion, or Looker to enrich dashboards, generate instant reports, and surface hidden trends with AI.',
                'tools' => '18 Tools',
            ]
        ];
    }

    #[Route('/', name: 'app_index')]
    public function index(): Response
    {
        return $this->render('index.html.twig', [
            'logos' => $this->getLogos(),
            'process' => $this->getProcess(),
            'cases' => $this->getCases(),
            'testimonials' => $this->getTestimonials(),
        ]);
    }

    #[Route('/index-2', name: 'app_index_2')]
    public function index2(): Response
    {
        return $this->render('index-2.html.twig', [
            'logos' => $this->getLogos(),
            'integrations' => $this->getIntegrations(),
            'testimonials' => $this->getTestimonials(),
            'cases' => $this->getCases(),
        ]);
    }

    #[Route('/about', name: 'app_about')]
    public function about(): Response
    {
        return $this->render('about.html.twig', [
            'teams' => $this->getTeams(),
            'researchs' => $this->getResearchs(),
        ]);
    }

    #[Route('/features', name: 'app_features')]
    public function features(): Response
    {
        return $this->render('features.html.twig');
    }

    #[Route('/pricing', name: 'app_pricing')]
    public function pricing(): Response
    {
        return $this->render('pricing.html.twig');
    }

    #[Route('/get-demo', name: 'app_get_demo')]
    public function getDemo(): Response
    {
        return $this->render('get-demo.html.twig');
    }

    #[Route('/join-wishlist', name: 'app_join_wishlist')]
    public function joinWishlist(): Response
    {
        return $this->render('join-wishlist.html.twig');
    }

    #[Route('/use-cases', name: 'app_use_cases')]
    public function useCases(): Response
    {
        return $this->render('use-cases.html.twig', [
            'cases' => $this->getCases(),
        ]);
    }

    #[Route('/use-case-details', name: 'app_use_case_details')]
    public function useCaseDetails(): Response
    {
        return $this->render('use-case-details.html.twig', [
            'financials' => $this->getFinancials(),
        ]);
    }

    #[Route('/blog', name: 'app_blog')]
    public function blog(): Response
    {
        return $this->render('blog.html.twig', [
            'blogs' => $this->getBlogs(),
        ]);
    }

    #[Route('/integration', name: 'app_integration')]
    public function integration(): Response
    {
        return $this->render('integration.html.twig', [
            'filters' => $this->getFilters(),
            'integrations' => $this->getIntegrations(),
        ]);
    }

    #[Route('/integration-details', name: 'app_integration_details')]
    public function integrationDetails(): Response
    {
        return $this->render('integration-details.html.twig', [
            'integrations' => $this->getIntegrations(),
        ]);
    }

    #[Route('/integration-category', name: 'app_integration_category')]
    public function integrationCategory(): Response
    {
        return $this->render('integration-category.html.twig', [
            'browse_integrations' => $this->getBrowseIntegrations(),
        ]);
    }

    #[Route('/ai-policy', name: 'app_ai_policy')]
    public function aiPolicy(): Response
    {
        return $this->render('ai-policy.html.twig');
    }

    #[Route('/error', name: 'app_error')]
    public function error(): Response
    {
        return $this->render('error.html.twig');
    }

    #[Route('/password-protected', name: 'app_password_protected')]
    public function passwordProtected(): Response
    {
        return $this->render('password-protected.html.twig');
    }

    #[Route('/security-and-privacy', name: 'app_security_and_privacy')]
    public function securityAndPrivacy(): Response
    {
        return $this->render('security-and-privacy.html.twig');
    }
}
