import { Bar, Foot } from "@/components/Brand";
import s from "./privacy.module.css";

export const metadata = { title: "Privacy", description: "What Evendoor keeps from the deposit survey, and where your photos and rent agreement stay." };

export default function Privacy() {
  return (
    <div className="sheet" data-scene="wood">
      <Bar />
      <main className={`leaf ${s.main}`}>
        <h1>What we keep, and what we never see</h1>
        <p className={s.lead}>The survey and the agreement check have no login. The survey never asks for your name, phone, email, address or landlord&apos;s name.</p>
        <h2>Your rent agreement</h2>
        <p>The agreement check runs inside your own browser. (Adding the agreement to a home in the app is different: that keeps a copy, as explained below.) Your file, its words and the results are never sent to us or anyone else, and they are gone when you close or reload the page. If you tap “Open in WhatsApp”, only the message you see is handed to WhatsApp.</p>
        <h2>Your move-in report</h2>
        <ul>
          <li><b>Without signing in,</b> your photos, notes, papers and PDF stay in this browser. We never receive them, unless you ask us to email you the PDF. GPS place is removed from every photo.</li>
          <li><b>If you sign in with Google,</b> we keep your name, email, notes, photos and the papers you add (such as your agreement or receipts), so you can open them on another phone. Files are in private storage, and only your account can open them.</li>
          <li><b>What the person who runs Evendoor can see:</b> your name, email, when you joined and last came, the name and type of each home, and how many checks, photos and papers it has. We may keep a short note, for example that you asked for help. We don&apos;t open your photos, your papers or what you wrote about the rooms.</li>
          <li><b>Emails:</b> we write when you first sign in, on each later sign-in so you notice if it wasn&apos;t you, and when your account is deleted. No advertising. They go out through Gmail.</li>
          <li><b>If you ask us to email the PDF,</b> it passes through our server to Gmail and is not kept there afterwards. A big PDF is stored in parts for the moment it takes to send it. We keep only a scrambled form of the address, to stop misuse. If you are signed in, the address is also saved with your home.</li>
          <li><b>If you ask your landlord to agree,</b> we make a private link. Whoever has it can see that report: its photos, your notes about the rooms and the names you added. They can&apos;t see your email, your papers or anything you add later. You can turn the link off. We keep the answer, the name they wrote, the time and their type of browser. We don&apos;t check who they are.</li>
          <li><b>If you are the landlord,</b> you need no account. Your email is optional, and is used only to send you a copy. The tenant sees just its first letter and the part after @. Photos you add, such as a bill, are kept in private storage, without their GPS place. The tenant can see them, and so can anyone who has the link.</li>
          <li><b>If you settle the deposit here,</b> we keep the deposit, each cut with its reason, amount and bill, and every answer with its time, for both of you to see. We never ask for bank details, and no money moves through Evendoor. If you write a letter to your landlord, it is made on your phone and kept like your other papers. We don&apos;t send it to anyone.</li>
          <li><b>The date on a PDF:</b> we receive only the PDF&apos;s fingerprint, a code that can&apos;t be turned back into the PDF, and keep the time.</li>
          <li><b>Deleting:</b> deleting a home or your account also deletes its photos and papers from our storage. The fingerprint stays, because it says nothing about you.</li>
          <li><b>Getting your data back:</b> sign in and choose “Download my data”. If you can&apos;t open your Google account any more, write to <a href="mailto:my.kk.works@gmail.com">my.kk.works@gmail.com</a> from the same email. We then send that email a private link that works for 48 hours.</li>
        </ul>
        <p>Before you send the PDF, look through the photos for people, papers or valuables that should not be shared.</p>
        <h2>What we keep from the survey</h2>
        <ul>
          <li>Your answers: city, type of home, year, rent, deposit, refund, reasons and your two yes or no answers.</li>
          <li>The area, if you typed one. Only the person who runs Evendoor can see it. It is never published.</li>
        </ul>
        <h2>What the public sees</h2>
        <p>Only totals, and only when at least 10 people are in the group. No single report is ever shown.</p>
        <h2>How we stop spam without tracking you</h2>
        <p>Your internet address is turned into a scrambled code that changes every day. We use it to count reports from one connection. It is not saved with your report and is deleted when a new day&apos;s reports start coming in.</p>
        <h2>In your browser</h2>
        <p>Your unfinished answers stay in this browser tab until you send them or close the tab. We use no advertising or tracking cookies. Signing in uses one cookie, only to keep you signed in.</p>
        <h2>Questions</h2>
        <p>Write to <a href="mailto:my.kk.works@gmail.com">my.kk.works@gmail.com</a>.</p>
        <h2>Deleting a report</h2>
        <p>Because a report has no name on it, we can&apos;t find yours later to delete it. Please send only what you are happy to share.</p>
      </main>
      <Foot />
    </div>
  );
}
