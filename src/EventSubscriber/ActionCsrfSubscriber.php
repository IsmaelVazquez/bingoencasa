<?php

namespace App\EventSubscriber;

use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Csrf\CsrfToken;
use Symfony\Component\Security\Csrf\CsrfTokenManagerInterface;

// El firewall valida el login y el logout. Las acciones fetch usan tokens
// de sesión separados para el panel y el juego.
class ActionCsrfSubscriber implements EventSubscriberInterface
{
    public function __construct(
        private CsrfTokenManagerInterface $csrfTokenManager,
    ) {}

    public static function getSubscribedEvents(): array
    {
        // Después del firewall (prioridad 8), para que el login lo resuelva él.
        return [KernelEvents::REQUEST => ['onKernelRequest', 0]];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        $request = $event->getRequest();

        if (!$event->isMainRequest() || $request->isMethodSafe()) {
            return;
        }

        $route = (string) $request->attributes->get('_route');
        $tokenId = match (true) {
            str_starts_with($route, 'app_admin_') => 'admin',
            str_starts_with($route, 'api_fiesta_') => 'fiesta',
            default => null,
        };
        if ($tokenId === null) {
            return;
        }

        $token = new CsrfToken($tokenId, (string) $request->headers->get('X-CSRF-Token'));
        if (!$this->csrfTokenManager->isTokenValid($token)) {
            $event->setResponse(new JsonResponse(['exito' => false, 'error' => 'Token CSRF no válido. Recarga la página.'], 403));
        }
    }
}
