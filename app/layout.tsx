export const metadata = {
  title: 'Stale onData Closure Reproduction',
  description: 'Reproduction for stale onData closure issue in @ai-sdk/react useChat',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
