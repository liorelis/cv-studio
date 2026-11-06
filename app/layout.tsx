import type { Metadata } from 'next';
import '../src/styles.css';

export const metadata: Metadata = {
  title: 'CV Studio - קורות החיים שלך',
  description: 'ממשק חינמי לבניית קורות חיים בעברית ובאנגלית, עם שאלות שעוזרות לזכור את מה שחשוב.',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700&family=Frank+Ruhl+Libre:wght@400;700&family=Heebo:wght@400;500;700&family=Rubik:wght@400;500;700&family=Secular+One&family=Amatic+SC:wght@700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
