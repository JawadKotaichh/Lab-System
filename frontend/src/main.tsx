import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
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

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
