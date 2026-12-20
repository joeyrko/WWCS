import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";

// Drop an image named "landing" (png, jpg, jpeg, webp, gif, avif or svg) into
// the public/ folder and this page shows only that image, full screen. With
// no such file it falls back to the original "Coming Soon" text below, so
// removing the image brings that back.
const LANDING_IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif", "avif", "svg"];

function findLandingImage(): string | null {
  for (const ext of LANDING_IMAGE_EXTENSIONS) {
    if (fs.existsSync(path.join(process.cwd(), "public", `landing.${ext}`))) {
      return `/landing.${ext}`;
    }
  }
  return null;
}

export function generateMetadata(): Metadata {
  return {
    title: findLandingImage() ? "World Wrestling Council" : "Coming Soon!",
    robots: { index: false, follow: false },
  };
}

export default function MaintenancePage() {
  const landingImage = findLandingImage();

  if (landingImage) {
    return (
      // Covers the whole screen, so the site's header and footer (which wrap
      // every page) stay out of sight without any change to the layout.
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black">
        {/* A plain <img>: the picture's size isn't known ahead of time. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={landingImage} alt="" className="h-full w-full object-contain" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-wwc-black px-4 text-center">
      <span className="mb-4 inline-block rounded-sm border border-wwc-red/50 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-wwc-red">
        WWC+
      </span>
      <h1 className="font-display text-4xl uppercase tracking-wide text-white sm:text-5xl">
        Coming Soon!
      </h1>
      <p className="mt-4 max-w-md text-wwc-grey-400">
        WWC+ isn&apos;t open yet — we&apos;re still uploading content and getting everything
        ready. Please don&apos;t attempt to sign up or subscribe until we&apos;re live.
      </p>
      <p className="mt-6 text-sm text-wwc-grey-500">
        Questions?{" "}
        <a
          href="mailto:wwcprdigital@gmail.com"
          className="text-wwc-red hover:underline"
        >
          wwcprdigital@gmail.com
        </a>
      </p>
    </div>
  );
}
