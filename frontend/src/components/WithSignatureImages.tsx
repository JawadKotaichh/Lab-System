import { useEffect, useState, type ReactNode } from "react";
import { getApiErrorMessage } from "../api";
import ActionButton from "./ActionButton";
import LoadingPage from "./LoadingPage/LoadingPage";
import { getSignatureImages, loadSignatureImages } from "./signatureImages";

// A PDF skips an image it cannot load without saying so. Load the signature
// first, so a signed PDF never comes out without it.
export default function WithSignatureImages({ show, children }: { show: boolean; children: ReactNode }) {
  const [ready, setReady] = useState(() => getSignatureImages() !== null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!show || ready) return;
    let cancelled = false;
    setError("");
    loadSignatureImages()
      .then(() => { if (!cancelled) setReady(true); })
      .catch(err => { if (!cancelled) setError(getApiErrorMessage(err, "Could not load the signature")); });
    return () => { cancelled = true; };
  }, [show, ready, attempt]);

  if (!show || ready) return <>{children}</>;
  if (error) return (
    <div role="alert" className="m-4 rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">
      <p className="mb-3">{error}</p>
      <ActionButton variant="secondary" onClick={() => setAttempt(count => count + 1)}>Try again</ActionButton>
    </div>
  );
  return <LoadingPage title="Loading signature ..." />;
}
