import HomeApp from "@/components/home/HomeApp";

export const metadata = {
  title: "My homes",
  description: "Make a dated photo report of your rented home, room by room. Works without internet.",
  appleWebApp: { capable: true, title: "Evendoor", statusBarStyle: "black" },
};

export default function AppPage() {
  return <HomeApp />;
}
