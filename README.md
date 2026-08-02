# face-recognition-brain

A full-stack application that detects faces in user-provided images. User
authentication is handled with PostgreSQL and bcrypt (hashed passwords), and a
per-user scan counter is stored in the database.

Face detection runs **entirely in the browser** using
[`@vladmandic/face-api`](https://github.com/vladmandic/face-api) (a maintained
fork of face-api.js) on TensorFlow.js. There is **no third-party AI API and no
API key** — the model weights are served locally and inference happens on the
client. The Express backend only handles auth, the scan counter, and a small
image proxy that lets the browser read pixels from arbitrary image URLs without
running into CORS restrictions.

