import './globals.css'

export const metadata = {
  title: 'Employee Turnover Cost Calculator',
  description: 'Calculate the true cost of employee turnover for Estonia, Latvia, and Lithuania',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
