import React, { lazy, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import "./App.css";
import HomeRoute from "./components/HomePage/HomePage";
import { homePath } from "./components/HomePage/homeContent";

// Home page visitors do not download the staff and patient system.
const App = lazy(() => import("./App"));
const ReportCheckPage = lazy(() => import("./components/ReportCheckPage"));

const router = createBrowserRouter([
  { path: homePath.en, element: <HomeRoute lang="en" /> },
  { path: homePath.ar, element: <HomeRoute lang="ar" /> },
  // The English page used to be here.
  { path: "/en", element: <Navigate to={homePath.en} replace /> },
  { path: "/check/:code", element: <Suspense fallback={null}><ReportCheckPage /></Suspense> },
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
