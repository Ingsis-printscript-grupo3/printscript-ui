# Printscript UI

This is a React project using Vite and Node.js 20. This README will guide you on how to set up and start the project locally.

## Prerequisites

Before you begin, ensure you have met the following requirements:

- You have installed Node.js 20 or later
- You have installed npm

## Getting Started

To get a local copy up and running, follow these steps:

### 1. Fork this Repository in your github account

### 2. Clone the Repository

```bash
git clone https://github.com/your-username/printscript-ui.git
```

###  3. Navigate to the Project Directory
```bash
cd printscript-ui
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Start the Development Server

```bash
npm run dev
```

This will start the Vite development server. You can now open your browser and navigate to http://localhost:5173/ to see the application running.

### Backend

The UI calls the API on its own origin. In development, Vite forwards those routes to the services (see
[vite.config.ts](vite.config.ts)). On the VMs that is nginx's job, configured in `snippet-searcher-infra`: it
currently forwards only `/snippets` and `/users`, so the other routes have to be added there before deploying
the UI. By default the dev server expects `snippet-service` on `localhost:8080` and `permission-service` on
`localhost:8081`. To use other addresses, set them in `.env`:

```
SNIPPET_SERVICE_URL=http://localhost:9080
PERMISSION_SERVICE_URL=http://localhost:9081
```

## Build production version

To use this UI in production you should use an optimized and static version, this command will generate this version in `dist` directory:  

```bash
npm run build
```

## Tests

The tests of the HTTP adapter run with Node's own test runner and need Node.js 22.6 or later:

```bash
npm test
```

## Cypress

To start cypress, make sure that the UI is running and enter: 

```bash
npm run cypress
```

## Auth0

The app requires signing in with Auth0 and sends the access token on every request. Copy `.env.example` to `.env`
before starting it. The domain, client id and audience are not secrets: they end up in the JavaScript the browser
downloads.

In Auth0, the application must be a *Single Page Application* with `http://localhost:5173` and
`http://localhost:3000` as callback, logout and web origin URLs, and it must be authorized to access the
`https://snippet-searcher-api` API. Before deploying the UI, add the dev and prod URLs to those three lists.

## Start working

1. Fork the Project
2. Do your magic

## Contributing

1. Create your Feature Branch in this repo (git checkout -b feature/AmazingFeature)
2. Commit your Changes (git commit -m 'Add some AmazingFeature')
3. Push to the Branch (git push origin feature/AmazingFeature)
4. Open a Pull Request

## Tasks

- [ ] Integrate Auth0 UI and private routes
- [ ] Integrate your endpoints to the UI (Create custom "SnippetOperations")
- [ ] Dockerize
- [ ] CI/CD
- [ ] Sockets*