import { Bar, Foot } from "@/components/Brand";
import s from "./privacy.module.css";

export const metadata = { title: "Privacy", description: "What Evendoor keeps from the deposit survey, and why your rent agreement never reaches us." };

export default function Privacy() {
  return (
    <div className="sheet">
      <Bar />
      <main className={s.main}>
        <h1>We don&apos;t know who you are</h1>
        <p className={s.lead}>The survey has no login. We never ask for your name, phone, email, address or landlord&apos;s name.</p>
        <h2>Your rent agreement</h2>
        <p>The agreement check runs inside your own browser. Your file, its words and the results are never sent to us or anyone else, and they are gone when you close or reload the page. If you tap “Open in WhatsApp”, only the message you see is handed to WhatsApp.</p>
        <h2>What we keep from the survey</h2>
        <ul>
          <li>Your answers: city, type of home, year, rent, deposit, refund, reasons and your two yes or no answers.</li>
          <li>The area, if you typed one. It is not shown to anyone yet.</li>
        </ul>
        <h2>What the public sees</h2>
        <p>Only totals, and only when at least 10 people are in the group. No single report is ever shown.</p>
        <h2>How we stop spam without tracking you</h2>
        <p>Your internet address is turned into a scrambled code that changes every day. We use it to count reports from one connection. It is not saved with your report and is deleted when a new day&apos;s reports start coming in.</p>
        <h2>In your browser</h2>
        <p>Your unfinished answers stay in this browser tab until you send them or close the tab. We use no advertising or tracking cookies.</p>
        <h2>Deleting a report</h2>
        <p>Because a report has no name on it, we can&apos;t find yours later to delete it. Please send only what you are happy to share.</p>
      </main>
      <Foot />
    </div>
  );
}
