<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Email;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Csrf\CsrfToken;
use Symfony\Component\Security\Csrf\CsrfTokenManagerInterface;

final class ContactController extends AbstractController
{
    #[Route('/contact', name: 'app_contact', methods: ['GET', 'POST'])]
    public function index(Request $request, MailerInterface $mailer, CsrfTokenManagerInterface $csrfTokenManager): Response
    {
        if ($request->isMethod('POST')) {
            $submittedToken = $request->request->get('_csrf_token');
            if (!$csrfTokenManager->isTokenValid(new CsrfToken('contact_form', $submittedToken))) {
                return new Response('Invalid CSRF token', 403);
            }
            $name = $request->request->get('name');
            $location = $request->request->get('location');
            $emailInput = $request->request->get('email');
            $project = $request->request->get('project');
            $number = $request->request->get('number');
            $message = $request->request->get('message');
    
            // Basic validation (or use Symfony validator)
            if (!$name || !$location || !$emailInput || !$project || !$number || !$message) {
                return new Response('Missing fields', 400);
            }
    
            $email = (new Email())
                ->from($emailInput)
                ->to('your-email@gmail.com') // Change to your email
                ->subject($project)
                ->html("
                    <p><strong>Name:</strong> {$name}</p>
                    <p><strong>Location:</strong> {$location}</p>
                    <p><strong>Email:</strong> {$emailInput}</p>
                    <p><strong>Number:</strong> {$number}</p>
                    <p><strong>Message:</strong></p>
                    <p>{$message}</p>
                ");
    
            try {
                $mailer->send($email);
            } catch (\Exception $e) {
                // Log the error and return a response for debugging
                return $this->json([
                    'status' => 'error',
                    'message' => 'Invalid CSRF token'
                ], 403);
            }
    
            return $this->json([
                'status' => 'success',
                'message' => 'Email sent successfully!'
            ]);
        }

        return $this->render('contact.html.twig');
    }
}