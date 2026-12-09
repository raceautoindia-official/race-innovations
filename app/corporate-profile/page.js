import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import React from 'react';


import Video from "./Video";
import ProfileSummary from "./ProfileSummary";
import JsonLd from "../components/JsonLd";
import { pageMetadata, breadcrumbJsonLd } from "../../lib/seo";

const description =
  "RACE Innovations corporate profile: vision and mission, Connect, Intellect and Technic services, syndicated research and clients. Read online or as a PDF.";

export const metadata = pageMetadata({
  path: "/corporate-profile",
  title: "Corporate Profile: Flipbook & PDF",
  description,
});

const jsonLd = [
  breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Corporate Profile", path: "/corporate-profile" },
  ]),
];

function ContactPage() {
  return (
    <>
      <JsonLd data={jsonLd} />
      <Navbar />
      <div className="main-content">
   <Video/>
   <ProfileSummary />
    </div>
      <Footer />
    </>
  );
}

export default ContactPage;
