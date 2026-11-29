/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

// Stored choice. Bump `v` if categories change so visitors are asked again.
const STORAGE_KEY = "somne_consent";
const VERSION = 1;
const OPEN_EVENT = "somne:open-cookie-settings";

type Choice = { v: number; analytics: boolean; marketing: boolean; ts: string };

function readChoice(): Choice | null {
    try {
        const c = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
        return c && c.v === VERSION ? c : null;
    } catch {
        return null;
    }
}

function applyChoice(analytics: boolean, marketing: boolean) {
    const choice: Choice = { v: VERSION, analytics, marketing, ts: new Date().toISOString() };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
    } catch {
        // Storage blocked: consent still applies for this page view
    }

    const w = window as any;
    w.dataLayer = w.dataLayer || [];
    // gtag must push the real `arguments` object; GTM ignores plain arrays for consent commands
    // eslint-disable-next-line prefer-rest-params
    const gtag = w.gtag || function () { w.dataLayer.push(arguments); };
    const m = marketing ? "granted" : "denied";
    gtag("consent", "update", {
        ad_storage: m,
        ad_user_data: m,
        ad_personalization: m,
        analytics_storage: analytics ? "granted" : "denied",
    });
    w.dataLayer.push({ event: "consent_update", consent_analytics: analytics, consent_marketing: marketing });

    // Meta Pixel (if already loaded by GTM) and Microsoft Clarity consent APIs
    if (typeof w.fbq === "function") w.fbq("consent", marketing ? "grant" : "revoke");
    if (typeof w.clarity === "function") {
        w.clarity("consentv2", {
            ad_Storage: m,
            analytics_Storage: analytics ? "granted" : "denied",
        });
    }
}

/** Opens the cookie settings panel from anywhere (e.g. footer link). */
export function openCookieSettings() {
    window.dispatchEvent(new Event(OPEN_EVENT));
}

export function CookieConsent() {
    const [open, setOpen] = useState(false);
    const [showDetails, setShowDetails] = useState(false);
    const [analytics, setAnalytics] = useState(false);
    const [marketing, setMarketing] = useState(false);

    useEffect(() => {
        const existing = readChoice();
        if (!existing) setOpen(true);
        else {
            setAnalytics(existing.analytics);
            setMarketing(existing.marketing);
        }
        const onOpen = () => {
            const c = readChoice();
            setAnalytics(c?.analytics ?? false);
            setMarketing(c?.marketing ?? false);
            setShowDetails(true);
            setOpen(true);
        };
        window.addEventListener(OPEN_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_EVENT, onOpen);
    }, []);

    if (!open) return null;

    const save = (a: boolean, m: boolean) => {
        applyChoice(a, m);
        setOpen(false);
        setShowDetails(false);
    };

    return (
        <div
            role="dialog"
            aria-live="polite"
            aria-label="Cookie preferences"
            className="fixed inset-x-0 bottom-0 z-[100] p-3 sm:p-4"
        >
            <div className="mx-auto max-w-3xl rounded-3xl border border-ink/10 bg-white p-5 shadow-medium sm:p-6">
                <h2 className="font-display text-xl text-ink">We value your privacy</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                    We use essential cookies to run our site. With your permission we'd also like to use
                    analytics cookies to improve it and marketing cookies (including Meta and Google) to
                    measure and personalise ads. See our{" "}
                    <Link to="/privacy" className="font-semibold text-ink underline underline-offset-2">
                        Privacy Policy
                    </Link>
                    .
                </p>

                {showDetails && (
                    <div className="mt-4 space-y-3 rounded-2xl bg-background p-4 text-sm">
                        <label className="flex items-start justify-between gap-4">
                            <span>
                                <span className="block font-bold text-ink">Essential</span>
                                <span className="text-muted-foreground">Cart, checkout and security. Always on.</span>
                            </span>
                            <input type="checkbox" checked disabled className="mt-1 h-5 w-5 accent-jade" />
                        </label>
                        <label className="flex items-start justify-between gap-4 cursor-pointer">
                            <span>
                                <span className="block font-bold text-ink">Analytics</span>
                                <span className="text-muted-foreground">Google Analytics and Microsoft Clarity.</span>
                            </span>
                            <input
                                type="checkbox"
                                checked={analytics}
                                onChange={(e) => setAnalytics(e.target.checked)}
                                className="mt-1 h-5 w-5 accent-jade"
                            />
                        </label>
                        <label className="flex items-start justify-between gap-4 cursor-pointer">
                            <span>
                                <span className="block font-bold text-ink">Marketing</span>
                                <span className="text-muted-foreground">Meta Pixel and Google Ads.</span>
                            </span>
                            <input
                                type="checkbox"
                                checked={marketing}
                                onChange={(e) => setMarketing(e.target.checked)}
                                className="mt-1 h-5 w-5 accent-jade"
                            />
                        </label>
                    </div>
                )}

                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
                    {showDetails ? (
                        <button
                            type="button"
                            onClick={() => save(analytics, marketing)}
                            className="h-11 rounded-full border border-ink/15 px-5 text-sm font-bold text-ink hover:bg-ink hover:text-white"
                        >
                            Save choices
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setShowDetails(true)}
                            className="h-11 rounded-full border border-ink/15 px-5 text-sm font-bold text-ink hover:bg-ink hover:text-white"
                        >
                            Manage
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => save(false, false)}
                        className="h-11 rounded-full border border-ink/15 px-5 text-sm font-bold text-ink hover:bg-ink hover:text-white"
                    >
                        Reject all
                    </button>
                    <button
                        type="button"
                        onClick={() => save(true, true)}
                        className="h-11 rounded-full bg-ink px-5 text-sm font-bold text-white hover:bg-terracotta"
                    >
                        Accept all
                    </button>
                </div>
            </div>
        </div>
    );
}
