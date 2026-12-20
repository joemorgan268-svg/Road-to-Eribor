import "./globals.css";

export const metadata = {
  title: "Road to Erebor",
  description: "Run Bilbo's journey from Bag End to the Lonely Mountain.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
