import './globals.css';

export const metadata = {
  title: 'PINOY AI HUSTLE - Make Money Online with AI & Whop',
  description: 'Ang pinakamadaling paraan para magsimulang kumita ng dolyar gamit ang AI at Whop na idinisenyo para sa mga Pilipino.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body>{children}</body>
    </html>
  );
}
