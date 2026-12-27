# Finde Año

Juegos para un grupo en la misma casa. Un ordenador hace de servidor y los móviles entran por la wifi escaneando un QR. No hay que instalar nada en los móviles y, una vez descargado, funciona sin internet.

- **Dibuja y adivina:** todos a la vez. Una persona dibuja, el resto escribe qué es, y el turno pasa al azar hasta que han dibujado todos. Se puede jugar con las palabras del grupo o mezcladas con las que vienen incluidas.
- **Trivia:** 5 preguntas sobre los 90 y principios de los 2000 que saltan por sorpresa a lo largo del día, separadas entre una y dos horas.
- **Búsqueda del tesoro:** cinco personas esconden un papel y guardan en la app dónde está. La palabra de cada papel da la pista del siguiente.
- **Ranking** común para todo.

## Ponerlo en marcha

1. En el ordenador de la casa, instala [Node.js](https://nodejs.org) (versión LTS).
2. Descarga este proyecto: botón verde **Code → Download ZIP**, y descomprímelo.
3. Arráncalo:
   - **Windows:** doble clic en `iniciar.bat`.
   - **Mac:** abre Terminal, escribe `bash ` (con el espacio), arrastra encima el archivo `iniciar.command` y pulsa Intro.
   - **Linux:** `node server.js`.
4. Se abre la pantalla de la casa con un QR. Los móviles, conectados a la **misma wifi**, lo escanean y ponen su nombre.

Deja la ventana abierta y el portátil enchufado y con la tapa levantada: si se duerme, se corta el juego. Al volver a arrancar se conservan jugadores, palabras y puntos.

## Si un móvil no conecta

- Si el ordenador pregunta si Node puede aceptar conexiones, di que sí.
- Apaga las VPN, en el ordenador y en el móvil.
- No uses la wifi «de invitados»: suele impedir que los dispositivos se vean entre sí. Si no hay otra, comparte internet desde un móvil y conectad todo a esa red.

## Avisos de la trivia

Un móvil con la pantalla bloqueada **no** recibe el aviso, porque los navegadores solo permiten notificaciones en páginas con HTTPS y esto es una red local. Pulsa «Activar sonido» en la pantalla de la casa: el ordenador suena cada vez que sale una pregunta. Cada una queda abierta 55 minutos, así que da tiempo a verla.

## Búsqueda del tesoro

1. Cinco personas entran en **Tesoro → Yo escondo uno** y describen el sitio exacto. La app les da la palabra que tienen que escribir en el papel.
2. Cada una puede escribir su pista o dejarla vacía para que la escriba Claude.
3. Con todas las pistas listas, se empieza desde la pantalla de la casa.

Cada jugador va a su ritmo y empieza por un papel distinto. Quien escondió un papel no tiene que buscar el suyo. Se ganan 50 puntos por papel, más 150, 100 y 50 para los tres primeros en acabar.

Los escondites se guardan solo en `data/estado.json`, que no se sube a GitHub.

## Cambiar cosas

- Gente del grupo: `data/jugadores.json`. Sus personajes: `public/caras.js`.
- Palabras del grupo que vienen puestas: `data/palabras-grupo.json`.
- Preguntas: `data/preguntas.json`. La primera respuesta de cada lista es la correcta; la app las baraja.
- Palabras incluidas: `data/palabras.json`.
- Horario y número de preguntas al día: en la pantalla de la casa, Trivia → Ajustes.
- Empezar de cero: apaga la app y borra `data/estado.json`.

Está pensado para una red de confianza: no lo publiques en internet. No usa paquetes externos. Pruebas: `npm test`.
