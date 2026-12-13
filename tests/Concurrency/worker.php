<?php

/*
 * Proceso hijo de ConcurrencyTest. Arranca el kernel de test, avisa con READY
 * y espera a que aparezca el fichero barrera para que todos los hijos ataquen
 * a la vez. Imprime el resultado en la última línea.
 *
 * php worker.php <barrera> acquire-room
 * php worker.php <barrera> init-pool <salas> <cartones>
 * php worker.php <barrera> take-cards <n>
 * php worker.php <barrera> json <sesion> <metodo> <uri> <cuerpo-json>
 * php worker.php <barrera> form <sesion> <uri> <campos-json>
 */

use App\Kernel;
use App\Repository\CardTemplateRepository;
use App\Repository\RoomRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Component\BrowserKit\Cookie;
use Symfony\Component\Dotenv\Dotenv;

require dirname(__DIR__, 2) . '/vendor/autoload.php';

$_SERVER['APP_ENV'] = $_ENV['APP_ENV'] = 'test';
(new Dotenv())->bootEnv(dirname(__DIR__, 2) . '/.env');

$kernel = new Kernel('test', false);
$kernel->boot();
$container = $kernel->getContainer()->get('test.service_container');
$em = $container->get(EntityManagerInterface::class);
$em->getConnection()->executeQuery('SELECT 1');

[, $barrier, $action] = $argv;
$args = array_slice($argv, 3);

$client = null;
if ($action === 'json' || $action === 'form') {
    $client = $container->get('test.client');
    if ($args[0] !== '') {
        $client->getCookieJar()->set(new Cookie('MOCKSESSID', $args[0]));
    }
    $token = $client->request('GET', '/fiesta/unirse')->filter('meta[name="fiesta-csrf"]')->attr('content');
}

echo "READY\n";
while (!file_exists($barrier)) {
    usleep(500);
}

switch ($action) {
    case 'init-pool':
        $command = (new Application($kernel))->find('app:init-pool');
        $tester = new CommandTester($command);
        $status = $tester->execute(['--rooms' => $args[0], '--cards' => $args[1]]);
        if ($status !== 0) {
            fwrite(STDERR, $tester->getDisplay());
            exit($status);
        }
        break;

    case 'acquire-room':
        $room = $container->get(RoomRepository::class)->acquireAvailableRoom();
        $em->flush();
        echo $room?->getId()?->toBase32() ?? '', "\n";
        break;

    case 'take-cards':
        $ids = $em->wrapInTransaction(fn () => array_map(
            fn ($t) => $t->getId(),
            $container->get(CardTemplateRepository::class)->getAvailableCards((int) $args[0]),
        ));
        echo implode(',', $ids), "\n";
        break;

    case 'json':
        $client->request($args[1], $args[2], server: ['CONTENT_TYPE' => 'application/json', 'HTTP_X_CSRF_TOKEN' => $token], content: $args[3]);
        echo $client->getResponse()->getStatusCode(), "\n";
        break;

    case 'form':
        $client->request('POST', $args[1], ['_token' => $token] + json_decode($args[2], true));
        echo $client->getResponse()->getStatusCode(), "\n";
        break;
}
