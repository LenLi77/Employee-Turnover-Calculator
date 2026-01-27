# Employee Turnover Cost Calculator

A professional calculator for estimating the true cost of employee turnover in Baltic countries (Estonia, Latvia, Lithuania).

## Features

- **Country-specific calculations** for Estonia, Latvia, and Lithuania
- **Position level adjustments** (Entry, Mid, Senior, Leadership)
- **Termination type handling** (Employee initiated, Employer initiated, Redundancy)
- **Comprehensive cost breakdown:**
  - **Direct Costs:** Separation, Recruitment, Onboarding & Training
  - **Indirect Costs:** Vacancy impact, Productivity ramp-up, Knowledge loss

### Configurable Inputs

- Monthly gross salary
- Years of service
- Garden leave period
- Recruitment costs (external recruiter, job ads, assessments)
- Onboarding costs (internal/external training, onboarding process, systems update)
- Timeline settings (vacancy days, training period, productivity ramp)

## Tech Stack

- Next.js 14
- React 18
- Tailwind CSS
- Lucide React (icons)

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/turnover-cost-calculator.git
cd turnover-cost-calculator
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000)

## Deployment to Vercel

### Option 1: Deploy via Vercel Dashboard

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) and sign in
3. Click "New Project"
4. Import your GitHub repository
5. Vercel will auto-detect Next.js settings
6. Click "Deploy"

### Option 2: Deploy via Vercel CLI

1. Install Vercel CLI:
```bash
npm i -g vercel
```

2. Deploy:
```bash
vercel
```

## Project Structure

```
turnover-cost-calculator/
├── app/
│   ├── page.js          # Main calculator component
│   ├── layout.js        # App layout with metadata
│   └── globals.css      # Global styles with Tailwind
├── package.json
├── next.config.js
├── tailwind.config.js
├── postcss.config.js
└── README.md
```

## Cost Calculation Logic

### Direct Costs

1. **Separation Costs**
   - Notice period pay
   - Garden leave
   - Severance (based on country and termination type)
   - Exit interview (3 hours × €30/h)
   - Knowledge transfer (5 days at 50% productivity)

2. **Recruitment Costs**
   - Job advertisements
   - External recruiter fees
   - HR time for recruitment
   - Manager time for interviews
   - Assessments and background checks

3. **Onboarding & Training**
   - Internal training (employee time + trainer time)
   - External training courses
   - Onboarding process (shadowing, meet-and-greet, tools setup)
   - Systems update (€500 fixed)

### Indirect Costs

4. **Vacancy Costs**
   - Team productivity loss (15% × team size × daily salary × vacancy days)
   - Team size varies by position: Entry=2, Mid=3, Senior/Leadership=5

5. **Productivity Ramp-Up**
   - New hire reduced output during learning period
   - Varies by position level (Entry: 20%, Mid: 50%, Senior: 70%, Leadership: 80%)

6. **Knowledge Loss**
   - Institutional knowledge value (10% of annual salary × position multiplier)

## License

MIT

## Support

For questions or feedback, please open an issue on GitHub.
