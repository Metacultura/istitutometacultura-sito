<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class BlogController extends AbstractController
{
    private array $blogs = [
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

    private array $blogs2 = [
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
        ]
    ];

    #[Route('/blog-details/{slug?}', name: 'app_blog_details')]
    public function details(string $slug = null): Response
    {
        $article = null;

        if ($slug) {
            foreach ($this->blogs as $item) {
                if ($this->slugify($item['title']) === $slug) {
                    $article = $item;
                    break;
                }
            }
        }

        return $this->render('blog-details.html.twig', [
            'article' => $article ?? ['img' => '', 'title' => ''],
            'blogs' => $this->blogs,
            'blogs2' => $this->blogs2,
        ]);
    }
    private function slugify(string $title): string
    {
        return strtolower(trim(preg_replace('/[^A-Za-z0-9-._+&!:]+/', '-', $title), '-'));
    }
}