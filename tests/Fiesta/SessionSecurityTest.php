<?php

namespace App\Tests\Fiesta;

use App\Entity\User;
use App\Tests\FiestaTestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Security\Http\SecurityRequestAttributes;

class SessionSecurityTest extends FiestaTestCase
{
    public function testRoomCreationRequiresThisBrowsersToken(): void
    {
        $this->host->request('POST', '/api/salas');
        self::assertSame(403, $this->statusCode($this->host));

        $other = $this->newBrowser();
        $other->request('POST', '/api/salas', server: ['HTTP_X_CSRF_TOKEN' => $this->fiestaToken($this->host)]);
        self::assertSame(403, $this->statusCode($other));
        self::assertSame(0, (int) $this->em()->getConnection()->fetchOne('SELECT COUNT(*) FROM room WHERE NOT is_available'));

        $this->createRoom();
    }

    public function testJoinRequiresAValidFormToken(): void
    {
        $code = $this->createRoom()['salaCodigo'];
        $guest = $this->newBrowser();
        $guest->request('POST', '/fiesta/unirse', ['codigo' => $code, 'pin' => $this->pinOf($code), 'apodo' => 'Ana']);
        self::assertSame(403, $this->statusCode($guest));
        self::assertSame(0, (int) $this->em()->getConnection()->fetchOne('SELECT COUNT(*) FROM player'));
        $this->join($code, 'Ana', $guest);
    }

    public function testRoomPrivilegesAreIndependentOfCsrf(): void
    {
        $code = $this->createRoom()['salaCodigo'];
        [$ana, $id] = $this->join($code, 'Ana');
        [$luis] = $this->join($code, 'Luis');
        $game = $this->createGame($code)['partidaId'];

        $this->host->request('POST', "/api/partidas/$game/comenzar");
        self::assertSame(403, $this->statusCode($this->host));
        $this->api($ana, 'POST', "/api/partidas/$game/comenzar");
        self::assertSame(403, $this->statusCode($ana));
        $this->api($luis, 'GET', "/api/jugadores/$id/cartones?partidaId=$game");
        self::assertSame(404, $this->statusCode($luis));
        $this->api($this->host, 'POST', "/api/partidas/$game/comenzar");
        self::assertSame('EN_JUEGO', $this->gameStatus($game));
    }

    public function testPanelUsesADifferentTokenAndCanLogOut(): void
    {
        $admin = (new User())->setEmail('panel-test@example.invalid')->setRoles(['ROLE_ADMIN'])->setPassword('disabled');
        $this->em()->persist($admin);
        $this->em()->flush();
        $this->host->loginUser($admin);
        try {
            $page = $this->host->request('GET', '/admin/settings');
            $adminToken = $page->filter('meta[name="csrf-token"]')->attr('content');
            $logout = $page->filter('input[name="_csrf_token"]')->attr('value');
            $body = ['key' => 'modo_bombo_enabled', 'enabled' => '1'];
            $this->host->request('POST', '/admin/settings/toggle', $body, server: ['HTTP_X_CSRF_TOKEN' => $this->fiestaToken($this->host)]);
            self::assertSame(403, $this->statusCode($this->host));
            $this->host->request('POST', '/admin/settings/toggle', $body, server: ['HTTP_X_CSRF_TOKEN' => $adminToken]);
            self::assertSame(200, $this->statusCode($this->host));
            $this->host->request('POST', '/logout', ['_csrf_token' => $logout]);
            $this->host->request('GET', '/admin/settings');
            self::assertTrue($this->host->getResponse()->isRedirect());
        } finally {
            $this->em()->getConnection()->executeStatement('DELETE FROM "user" WHERE email = ?', [$admin->getEmail()]);
        }
    }

    public function testAdminLoginLimiterAppliesToAccountAndAddress(): void
    {
        $limiter = static::getContainer()->get('security.login_throttling.main.limiter');
        $request = Request::create('/admin/login', 'POST');
        $request->attributes->set(SecurityRequestAttributes::LAST_USERNAME, 'panel-test@example.invalid');
        for ($i = 0; $i < 5; ++$i) {
            self::assertTrue($limiter->consume($request)->isAccepted());
        }
        self::assertFalse($limiter->consume($request)->isAccepted());
        $limiter->reset($request);
        self::assertTrue($limiter->consume($request)->isAccepted());
    }
}
