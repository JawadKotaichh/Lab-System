import React, { lazy, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "./App.css";
import HomeRoute from "./components/HomePage/HomePage";

// Home page visitors do not download the staff and patient system.
const App = lazy(() => import("./App"));

const router = createBrowserRouter([
  { path: "/", element: <HomeRoute lang="ar" /> },
  { path: "/en", element: <HomeRoute lang="en" /> },
  { path: "*", element: <Suspense fallback={null}><App /></Suspense> },
]);

const root = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);

// The built home pages already contain their text. Every other page starts empty.
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
