import { inlayer } from "@inlayer/web";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

/**
 * Connects the page once it runs in the browser, with React Router's navigate, so the app's
 * navigate(path) moves the page without a reload. Returns whether it runs inside an inlayer app.
 * @returns {boolean}
 */
export function useInlayer() {
  const navigate = useNavigate();
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    /** @type {import("@inlayer/web").WebBridge<import("../../contract").FrameworkBridge>} */
    const bridge = inlayer({ web: { ping: () => "pong from React Router" }, navigate });
    setAvailable(bridge.available);
  }, [navigate]);
  return available;
}
