import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Users, DollarSign, Info } from 'lucide-react';

// OPTIMIZATION: Move static objects outside component to prevent recreation on every render
const COUNTRIES = {
  EE: { 
    name: 'Estonia', 
    noticePeriod: 30, 
    severanceFormula: 'average'
  },
  LV: { 
    name: 'Latvia', 
    noticePeriod: 30, 
    severanceFormula: 'average'
  },
  LT: { 
    name: 'Lithuania', 
    noticePeriod: 20,
    severanceFormula: 'months'
  }
};

const POSITION_DEFAULTS = {
  entry: {
    name: 'Entry Level',
    multiplier: 0.5,
    productivity: 0.8,
    recruitmentDays: 15,
    trainingDays: 30,
    hrHours: 10,
    managerHours: 15,
    productivityRamp: 30,
    vacancyDays: 10
  },
  mid: {
    name: 'Mid Level',
    multiplier: 1.0,
    productivity: 0.5,
    recruitmentDays: 30,
    trainingDays: 60,
    hrHours: 10,
    managerHours: 15,
    productivityRamp: 60,
    vacancyDays: 30
  },
  senior: {
    name: 'Senior',
    multiplier: 1.5,
    productivity: 0.3,
    recruitmentDays: 60,
    trainingDays: 60,
    hrHours: 40,
    managerHours: 25,
    productivityRamp: 90,
    vacancyDays: 60
  },
  leadership: {
    name: 'Leadership',
    multiplier: 2.0,
    productivity: 0.2,
    recruitmentDays: 60,
    trainingDays: 60,
    hrHours: 40,
    managerHours: 25,
    productivityRamp: 90,
    vacancyDays: 60
  }
};

const HR_HOURLY_RATE = 30; // EUR (standard HR hourly rate)

// OPTIMIZATION: Move components outside to prevent recreation on every render
const CostCard = ({ title, amount, color, items, info }) => (
  <div className={`bg-white rounded-lg p-5 border-l-4 ${color} shadow-sm`}>
    <div className="flex items-center gap-1 mb-2">
      <div className="text-sm font-medium text-slate-600">{title}</div>
      {info && (
        <div className="group relative inline-block">
          <Info className="w-4 h-4 text-slate-400 cursor-help" />
          <div className="absolute left-0 top-6 w-80 bg-slate-800 text-white text-xs rounded p-3 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 whitespace-normal leading-relaxed">
            {info}
          </div>
        </div>
      )}
    </div>
    <div className="text-2xl font-bold text-slate-800 mb-3">€{amount.toFixed(2)}</div>
    {items && items.length > 0 && (
      <div className="space-y-1">
        {items.map((item, idx) => (
          <div key={idx} className="flex justify-between text-xs text-slate-600">
            <span>{item.label}</span>
            <span className="font-mono">€{(typeof item.value === 'number' ? item.value : 0).toFixed(0)}</span>
          </div>
        ))}
      </div>
    )}
  </div>
);

const InfoTooltip = ({ text }) => (
  <div className="group relative inline-block ml-1">
    <Info className="w-4 h-4 text-slate-400 cursor-help inline" />
    <div className="absolute left-0 top-6 w-64 bg-slate-800 text-white text-xs rounded p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 whitespace-normal">
      {text}
    </div>
  </div>
);

export default function TurnoverCostCalculator() {
  const [country, setCountry] = useState('EE');
  const [position, setPosition] = useState('mid');
  const [monthlySalary, setMonthlySalary] = useState('3000');
  
  // Termination conditions
  const [terminationType, setTerminationType] = useState('employee');
  const [yearsOfService, setYearsOfService] = useState('2');
  const [hasGardenLeave, setHasGardenLeave] = useState(false);
  const [gardenLeaveMonths, setGardenLeaveMonths] = useState('0');
  
  // Recruitment costs
  const [useOutsourcedRecruiter, setUseOutsourcedRecruiter] = useState(false);
  const [recruiterFeeAmount, setRecruiterFeeAmount] = useState('');
  const [useJobBoard, setUseJobBoard] = useState(true);
  const [jobBoardCost, setJobBoardCost] = useState('300');
  const [useAssessments, setUseAssessments] = useState(true);
  const [assessmentCost, setAssessmentCost] = useState('200');
  
  // Timeline settings
  const [recruitmentDays, setRecruitmentDays] = useState('30');
  const [vacancyDays, setVacancyDays] = useState('30');
  const [trainingDays, setTrainingDays] = useState('60');
  const [productivityRampDays, setProductivityRampDays] = useState('60');
  const [hrHoursPerHire, setHrHoursPerHire] = useState('10');
  const [managerHoursPerHire, setManagerHoursPerHire] = useState('15');

  // Onboarding costs
  const [internalTrainingHours, setInternalTrainingHours] = useState('8');
  const [externalTrainingCost, setExternalTrainingCost] = useState('0');
  const [onboardingDays, setOnboardingDays] = useState('5');

  // Update defaults when position changes
  useEffect(() => {
    const defaults = POSITION_DEFAULTS[position];
    setRecruitmentDays(defaults.recruitmentDays.toString());
    setTrainingDays(defaults.trainingDays.toString());
    setHrHoursPerHire(defaults.hrHours.toString());
    setManagerHoursPerHire(defaults.managerHours.toString());
    setProductivityRampDays(defaults.productivityRamp.toString());
    setVacancyDays(defaults.vacancyDays.toString());
  }, [position]);

  // OPTIMIZATION: Memoize all calculations to prevent recalculation on unrelated state changes
  const calculations = useMemo(() => {
    const salary = parseFloat(monthlySalary) || 0;
    const annualSalary = salary * 12;
    const dailySalary = annualSalary / 260; // ~260 working days per year
    const years = parseFloat(yearsOfService) || 0;

    const posData = POSITION_DEFAULTS[position];
    const countryData = COUNTRIES[country];

    // Calculate severance based on termination type and country
    const getSeveranceCost = () => {
      if (terminationType === 'employee') {
        return 0; // No severance for employee-initiated termination
      }
      
      if (terminationType === 'employer') {
        // Employer-initiated without redundancy - typically no statutory severance in Baltics
        // But some companies may offer severance packages
        return 0;
      }
      
      if (terminationType === 'redundancy') {
        // Redundancy - statutory severance applies
        if (country === 'EE') {
          // Estonia: Employer pays 1 month salary
          // Unemployment Insurance Fund pays additional 1-2 months for 5+ years
          let employerPart = salary; // 1 month
          let fundPart = 0;
          if (years >= 10) {
            fundPart = salary * 2; // +2 months from fund
          } else if (years >= 5) {
            fundPart = salary * 1; // +1 month from fund
          }
          return employerPart + fundPart;
        } else if (country === 'LV') {
          // Latvia: Severance based on length of service
          // < 5 years: 1 month
          // 5-10 years: 2 months
          // 10-20 years: 3 months
          // 20+ years: 4 months
          if (years < 5) return salary;
          if (years < 10) return salary * 2;
          if (years < 20) return salary * 3;
          return salary * 4;
        } else if (country === 'LT') {
          // Lithuania: Severance based on years of service
          // < 1 year: 0.5 month (or 1 month depending on grounds)
          // 1-20 years: 2 months
          // 20+ years: 6 months
          if (years < 1) return salary * 0.5;
          if (years < 20) return salary * 2;
          return salary * 6;
        }
      }
      return 0;
    };

    // 1. Separation Costs
    const noticePeriodCost = (terminationType === 'employee') 
      ? 0 
      : (countryData.noticePeriod / 260) * annualSalary;
    const gardenLeaveCost = hasGardenLeave ? (parseFloat(gardenLeaveMonths) || 0) * salary : 0;
    const severanceCost = getSeveranceCost();
    const exitInterviewCost = 3 * HR_HOURLY_RATE; // 3 hours
    const knowledgeTransferCost = 5 * dailySalary * 0.5; // 5 days at 50% productivity
    
    const totalSeparationCost = noticePeriodCost + gardenLeaveCost + severanceCost + exitInterviewCost + knowledgeTransferCost;

    // 2. Recruitment Costs
    const jobPostingCost = useJobBoard ? (parseFloat(jobBoardCost) || 0) : 0;
    const recruiterFee = useOutsourcedRecruiter ? (parseFloat(recruiterFeeAmount) || 0) : 0;
    const assessmentsFee = useAssessments ? (parseFloat(assessmentCost) || 0) : 0;
    const hrRecruitmentCost = parseFloat(hrHoursPerHire) * HR_HOURLY_RATE;
    
    // Manager hourly rate based on 1.5x employee salary / 168 hours per month
    const managerMonthlySalary = salary * 1.5;
    const managerHourlyRate = managerMonthlySalary / 168;
    const managerRecruitmentCost = parseFloat(managerHoursPerHire) * managerHourlyRate;
    
    const totalRecruitmentCost = jobPostingCost + recruiterFee + hrRecruitmentCost + managerRecruitmentCost + assessmentsFee;

    // 3. Vacancy Costs (Lost Productivity) - team size depends on job level
    const vacancyDaysNum = parseFloat(vacancyDays) || 0;
    const teamProductivityLoss = 0.15; // 15% team productivity loss during vacancy
    // Team size based on position level
    const teamSize = (position === 'entry') ? 2 : (position === 'mid') ? 3 : 5;
    const vacancyCost = vacancyDaysNum * dailySalary * teamProductivityLoss * teamSize;

    // 4. Onboarding & Training Costs
    // Internal training cost (hours × employee hourly rate based on their salary)
    const internalTrainingHrs = parseFloat(internalTrainingHours) || 0;
    const employeeHourlyRate = salary / 168; // monthly salary / avg monthly hours
    const internalTrainingCost = internalTrainingHrs * employeeHourlyRate;
    
    // Internal Trainer cost (same hours as internal training × €30/h)
    const internalTrainerCost = internalTrainingHrs * HR_HOURLY_RATE;
    
    // External training cost (direct input)
    const externalTrainingCostValue = parseFloat(externalTrainingCost) || 0;
    
    // Onboarding process cost (employee days × daily salary + manager involvement at 1.5× daily salary)
    const onboardingDaysNum = parseFloat(onboardingDays) || 0;
    const managerDailySalary = dailySalary * 1.5;
    const onboardingProcessCost = (onboardingDaysNum * dailySalary) + (onboardingDaysNum * managerDailySalary);
    
    // Systems update - fixed cost
    const systemsUpdateCost = 500;
    
    const totalOnboardingCost = internalTrainingCost + internalTrainerCost + externalTrainingCostValue + onboardingProcessCost + systemsUpdateCost;

    // 5. Productivity Ramp-Up Costs
    const rampDaysNum = parseFloat(productivityRampDays) || 0;
    const avgProductivityDuringRamp = posData.productivity;
    const productivityLoss = 1 - avgProductivityDuringRamp;
    const rampUpCost = rampDaysNum * dailySalary * productivityLoss;

    // 6. Knowledge Loss (intangible but estimated)
    const knowledgeLossCost = annualSalary * 0.1 * posData.multiplier; // 10-20% of annual salary

    // Total Cost Per Turnover
    const totalDirectCosts = totalSeparationCost + totalRecruitmentCost + totalOnboardingCost;
    const totalIndirectCosts = vacancyCost + rampUpCost + knowledgeLossCost;
    const totalCostPerTurnover = totalDirectCosts + totalIndirectCosts;
    const costAsPercentOfSalary = annualSalary > 0 ? (totalCostPerTurnover / annualSalary) * 100 : 0;

    return {
      salary,
      annualSalary,
      dailySalary,
      years,
      posData,
      countryData,
      noticePeriodCost,
      gardenLeaveCost,
      severanceCost,
      exitInterviewCost,
      knowledgeTransferCost,
      totalSeparationCost,
      jobPostingCost,
      recruiterFee,
      assessmentsFee,
      hrRecruitmentCost,
      managerHourlyRate,
      managerRecruitmentCost,
      totalRecruitmentCost,
      internalTrainingCost,
      internalTrainerCost,
      employeeHourlyRate,
      externalTrainingCostValue,
      onboardingProcessCost,
      systemsUpdateCost,
      teamSize,
      totalOnboardingCost,
      vacancyCost,
      rampUpCost,
      knowledgeLossCost,
      totalDirectCosts,
      totalIndirectCosts,
      totalCostPerTurnover,
      costAsPercentOfSalary
    };
  }, [
    monthlySalary,
    yearsOfService,
    terminationType,
    country,
    position,
    hasGardenLeave,
    gardenLeaveMonths,
    useOutsourcedRecruiter,
    recruiterFeeAmount,
    useJobBoard,
    jobBoardCost,
    useAssessments,
    assessmentCost,
    vacancyDays,
    trainingDays,
    productivityRampDays,
    hrHoursPerHire,
    managerHoursPerHire,
    internalTrainingHours,
    externalTrainingCost,
    onboardingDays
  ]);

  // Destructure for easier access in JSX
  const {
    salary,
    annualSalary,
    years,
    posData,
    countryData,
    noticePeriodCost,
    gardenLeaveCost,
    severanceCost,
    exitInterviewCost,
    knowledgeTransferCost,
    totalSeparationCost,
    jobPostingCost,
    recruiterFee,
    assessmentsFee,
    hrRecruitmentCost,
    managerHourlyRate,
    managerRecruitmentCost,
    totalRecruitmentCost,
    internalTrainingCost,
    internalTrainerCost,
    employeeHourlyRate,
    externalTrainingCostValue,
    onboardingProcessCost,
    systemsUpdateCost,
    teamSize,
    totalOnboardingCost,
    vacancyCost,
    rampUpCost,
    knowledgeLossCost,
    totalDirectCosts,
    totalIndirectCosts,
    totalCostPerTurnover,
    costAsPercentOfSalary
  } = calculations;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 md:p-10">
          {/* Header */}
          <div className="mb-8 pb-6 border-b border-slate-200">
            <div className="flex items-center gap-3 mb-3">
              <Users className="w-7 h-7 text-red-600" />
              <h1 className="text-3xl font-light text-slate-800">Employee Turnover Cost Calculator</h1>
            </div>
            <p className="text-slate-600 text-sm">
              Calculate the true cost of losing one employee in {COUNTRIES[country].name}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column - Inputs */}
            <div className="lg:col-span-2 space-y-6">
              {/* Basic Information */}
              <div className="bg-slate-50 rounded-lg p-5 border border-slate-200">
                <h3 className="text-lg font-medium text-slate-800 mb-4">Employee Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Country</label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="EE">🇪🇪 Estonia</option>
                      <option value="LV">🇱🇻 Latvia</option>
                      <option value="LT">🇱🇹 Lithuania</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Position Level</label>
                    <select
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="entry">Entry Level</option>
                      <option value="mid">Mid Level</option>
                      <option value="senior">Senior</option>
                      <option value="leadership">Leadership</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Monthly Gross Salary (€)
                      <InfoTooltip text="The departing employee's monthly gross salary" />
                    </label>
                    <input
                      type="number"
                      value={monthlySalary}
                      onChange={(e) => setMonthlySalary(e.target.value)}
                      placeholder="3000"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                </div>
                {annualSalary > 0 && (
                  <div className="mt-3 text-sm text-slate-600">
                    Annual Salary: <span className="font-semibold text-slate-800">€{annualSalary.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Termination Conditions */}
              <div className="bg-white rounded-lg p-5 border border-slate-200">
                <h3 className="text-lg font-medium text-slate-800 mb-4">Termination Conditions</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Termination Type
                      <InfoTooltip text="Type of termination affects severance pay requirements. Redundancy typically requires statutory severance in Baltic countries." />
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <button
                        onClick={() => setTerminationType('employee')}
                        className={`px-4 py-3 rounded-lg border-2 text-sm font-medium transition-all ${
                          terminationType === 'employee' 
                            ? 'border-red-600 bg-red-50 text-red-700' 
                            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        Employee Initiated
                      </button>
                      <button
                        onClick={() => setTerminationType('employer')}
                        className={`px-4 py-3 rounded-lg border-2 text-sm font-medium transition-all ${
                          terminationType === 'employer' 
                            ? 'border-red-600 bg-red-50 text-red-700' 
                            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        Employer Initiated
                      </button>
                      <button
                        onClick={() => setTerminationType('redundancy')}
                        className={`px-4 py-3 rounded-lg border-2 text-sm font-medium transition-all ${
                          terminationType === 'redundancy' 
                            ? 'border-red-600 bg-red-50 text-red-700' 
                            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        Redundancy
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Years of Service
                        <InfoTooltip text="Length of employment affects severance calculations in redundancy situations" />
                      </label>
                      <input
                        type="number"
                        value={yearsOfService}
                        onChange={(e) => setYearsOfService(e.target.value)}
                        placeholder="2"
                        step="0.5"
                        min="0"
                        className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Garden Leave (months)
                        <InfoTooltip text="Garden leave is a period when an employee who is leaving remains on payroll but is not required to work or attend the office. Common for senior roles or those with access to sensitive information, it prevents the employee from joining competitors immediately while protecting company interests." />
                      </label>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={hasGardenLeave}
                            onChange={(e) => setHasGardenLeave(e.target.checked)}
                            className="w-5 h-5 text-red-600 focus:ring-red-500 rounded"
                          />
                          <span className="text-sm text-slate-700">Enable</span>
                        </label>
                        {hasGardenLeave && (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="number"
                              value={gardenLeaveMonths}
                              onChange={(e) => setGardenLeaveMonths(e.target.value)}
                              placeholder="0"
                              step="0.5"
                              min="0"
                              className="flex-1 px-3 py-2 border border-slate-300 rounded bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                            />
                            <span className="text-sm text-slate-600">months</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {severanceCost > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <div className="flex items-start gap-2">
                        <Info className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-amber-900 text-sm mb-1">Severance Pay Required</div>
                          <div className="text-xs text-amber-800">
                            {country === 'EE' && (
                              <>
                                Estonia: 1 month salary paid by employer (€{salary.toFixed(2)})
                                {years >= 5 && (
                                  <> + {years >= 10 ? '2' : '1'} month{years >= 10 ? 's' : ''} from Unemployment Insurance Fund (€{(years >= 10 ? salary * 2 : salary).toFixed(2)})</>
                                )}
                                {' = €'}{severanceCost.toFixed(2)} total
                              </>
                            )}
                            {country === 'LV' && (
                              <>
                                Latvia: {years < 5 ? '1' : years < 10 ? '2' : years < 20 ? '3' : '4'} month{(years < 5 ? 1 : years < 10 ? 2 : years < 20 ? 3 : 4) !== 1 ? 's' : ''} salary based on {years.toFixed(1)} years of service = €{severanceCost.toFixed(2)}
                              </>
                            )}
                            {country === 'LT' && (
                              <>
                                Lithuania: {years < 1 ? '0.5' : years < 20 ? '2' : '6'} month{(years < 1 ? 0.5 : years < 20 ? 2 : 6) !== 1 ? 's' : ''} salary based on {years.toFixed(1)} years of service = €{severanceCost.toFixed(2)}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Recruitment Costs */}
              <div className="bg-white rounded-lg p-5 border border-slate-200">
                <h3 className="text-lg font-medium text-slate-800 mb-4">Recruitment Costs</h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <input
                        type="checkbox"
                        checked={useOutsourcedRecruiter}
                        onChange={(e) => setUseOutsourcedRecruiter(e.target.checked)}
                        className="w-5 h-5 text-red-600 focus:ring-red-500 rounded"
                      />
                      <label className="text-sm font-medium text-slate-700 cursor-pointer" onClick={() => setUseOutsourcedRecruiter(!useOutsourcedRecruiter)}>
                        External Recruiter Fee
                        <InfoTooltip text="External recruitment agency fee (flat fee or based on agreement)" />
                      </label>
                    </div>
                    {useOutsourcedRecruiter && (
                      <div className="pl-7">
                        <label className="block text-sm text-slate-600 mb-2">Recruiter Fee (€)</label>
                        <input
                          type="number"
                          value={recruiterFeeAmount}
                          onChange={(e) => setRecruiterFeeAmount(e.target.value)}
                          placeholder="5000"
                          step="100"
                          min="0"
                          className="w-full md:w-64 px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          Total recruitment agency cost
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <input
                        type="checkbox"
                        checked={useJobBoard}
                        onChange={(e) => setUseJobBoard(e.target.checked)}
                        className="w-5 h-5 text-red-600 focus:ring-red-500 rounded"
                      />
                      <label className="text-sm font-medium text-slate-700 cursor-pointer" onClick={() => setUseJobBoard(!useJobBoard)}>
                        Job Ad
                        <InfoTooltip text="Cost of posting job ads on job boards like CV.ee, CV-Online, LinkedIn, etc." />
                      </label>
                    </div>
                    {useJobBoard && (
                      <div className="pl-7">
                        <label className="block text-sm text-slate-600 mb-2">Job Ad Cost (€)</label>
                        <input
                          type="number"
                          value={jobBoardCost}
                          onChange={(e) => setJobBoardCost(e.target.value)}
                          placeholder="300"
                          step="50"
                          min="0"
                          className="w-full md:w-64 px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          Total cost for job posting and advertising
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <input
                        type="checkbox"
                        checked={useAssessments}
                        onChange={(e) => setUseAssessments(e.target.checked)}
                        className="w-5 h-5 text-red-600 focus:ring-red-500 rounded"
                      />
                      <label className="text-sm font-medium text-slate-700 cursor-pointer" onClick={() => setUseAssessments(!useAssessments)}>
                        Using Assessments & Tests
                        <InfoTooltip text="Cost of candidate testing, background checks, technical assessments, personality tests, etc." />
                      </label>
                    </div>
                    {useAssessments && (
                      <div className="pl-7">
                        <label className="block text-sm text-slate-600 mb-2">Assessment Cost (€)</label>
                        <input
                          type="number"
                          value={assessmentCost}
                          onChange={(e) => setAssessmentCost(e.target.value)}
                          placeholder="200"
                          step="50"
                          min="0"
                          className="w-full md:w-64 px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          Background checks, technical tests, assessments
                        </p>
                      </div>
                    )}
                  </div>

                  {totalRecruitmentCost > 0 && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <div className="flex items-start gap-2">
                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <div className="font-semibold text-blue-900 text-sm mb-2">Total Recruitment Cost</div>
                          <div className="space-y-1 text-xs text-blue-800">
                            {recruiterFee > 0 && <div>• External Recruiter Fee: €{recruiterFee.toFixed(2)}</div>}
                            {jobPostingCost > 0 && <div>• Job Ad: €{jobPostingCost.toFixed(2)}</div>}
                            {assessmentsFee > 0 && <div>• Assessments: €{assessmentsFee.toFixed(2)}</div>}
                            <div>• HR Time: €{hrRecruitmentCost.toFixed(2)} ({hrHoursPerHire}h × €{HR_HOURLY_RATE}/h)</div>
                            <div>• Manager Time: €{managerRecruitmentCost.toFixed(2)} ({managerHoursPerHire}h × €{managerHourlyRate.toFixed(2)}/h)</div>
                            <div className="pt-2 border-t border-blue-300 font-semibold">Total: €{totalRecruitmentCost.toFixed(2)}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Timeline Settings */}
              <div className="bg-white rounded-lg p-5 border border-slate-200">
                <h3 className="text-lg font-medium text-slate-800 mb-4">Timeline Settings</h3>
                <p className="text-sm text-slate-600 mb-4">
                  Default values are set based on {posData.name} position. Adjust as needed for your specific scenario.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Recruitment Period (days)
                      <InfoTooltip text="Time from job posting to offer acceptance" />
                    </label>
                    <input
                      type="number"
                      value={recruitmentDays}
                      onChange={(e) => setRecruitmentDays(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Total Vacancy Days
                      <InfoTooltip text="Days the position remains unfilled (including notice period)" />
                    </label>
                    <input
                      type="number"
                      value={vacancyDays}
                      onChange={(e) => setVacancyDays(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Training Period (days)
                      <InfoTooltip text="Days of formal training and onboarding" />
                    </label>
                    <input
                      type="number"
                      value={trainingDays}
                      onChange={(e) => setTrainingDays(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Productivity Ramp (days)
                      <InfoTooltip text="Days until new hire reaches full productivity" />
                    </label>
                    <input
                      type="number"
                      value={productivityRampDays}
                      onChange={(e) => setProductivityRampDays(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      HR Hours per Hire
                      <InfoTooltip text="Total HR time spent on recruitment process" />
                    </label>
                    <input
                      type="number"
                      value={hrHoursPerHire}
                      onChange={(e) => setHrHoursPerHire(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Manager Hours per Hire
                      <InfoTooltip text="Manager time for interviews and decision-making" />
                    </label>
                    <input
                      type="number"
                      value={managerHoursPerHire}
                      onChange={(e) => setManagerHoursPerHire(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                </div>
              </div>

              {/* Onboarding Costs */}
              <div className="bg-white rounded-lg p-5 border border-slate-200">
                <h3 className="text-lg font-medium text-slate-800 mb-4">Onboarding Costs</h3>
                <p className="text-sm text-slate-600 mb-4">
                  Configure the costs associated with onboarding a new employee. These values feed into the "3. Onboarding & Training" cost breakdown.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Compulsory Internal Training (hours)
                      <InfoTooltip text="Hours of mandatory internal training (compliance, systems, processes). Employee cost calculated based on their hourly rate. Internal Trainer cost calculated at €30/hour." />
                    </label>
                    <input
                      type="number"
                      value={internalTrainingHours}
                      onChange={(e) => setInternalTrainingHours(e.target.value)}
                      placeholder="8"
                      min="0"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                    {internalTrainingCost > 0 && (
                      <div className="text-xs text-slate-500 mt-1">
                        <div>Employee cost: €{internalTrainingCost.toFixed(0)} ({internalTrainingHours}h × €{employeeHourlyRate.toFixed(2)}/h)</div>
                        <div>Internal Trainer: €{internalTrainerCost.toFixed(0)} ({internalTrainingHours}h × €{HR_HOURLY_RATE}/h)</div>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Compulsory External Training (€)
                      <InfoTooltip text="Direct cost of external training courses, certifications, or workshops required for the role." />
                    </label>
                    <input
                      type="number"
                      value={externalTrainingCost}
                      onChange={(e) => setExternalTrainingCost(e.target.value)}
                      placeholder="0"
                      min="0"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Onboarding Process (days)
                      <InfoTooltip text="Days spent on shadowing, meet-and-greet, time with buddies, acquiring tools, familiarizing with internal processes, decision-making norms, etc. Cost = Employee days × daily salary + Manager involvement at 1.5× daily salary." />
                    </label>
                    <input
                      type="number"
                      value={onboardingDays}
                      onChange={(e) => setOnboardingDays(e.target.value)}
                      placeholder="5"
                      min="0"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                    {onboardingProcessCost > 0 && (
                      <p className="text-xs text-slate-500 mt-1">Cost: €{onboardingProcessCost.toFixed(0)} (employee + manager time)</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Systems Update
                      <InfoTooltip text="Fixed cost for IT setup, equipment configuration, access provisioning, and system updates." />
                    </label>
                    <div className="px-4 py-2.5 border border-slate-200 rounded bg-slate-50 text-slate-700">
                      <span className="font-semibold">€{systemsUpdateCost.toFixed(0)}</span> (fixed cost)
                      <p className="text-xs text-slate-500 mt-1">IT setup, equipment, access provisioning</p>
                    </div>
                  </div>
                </div>

                {/* Onboarding Cost Summary */}
                <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <div className="flex items-start gap-2">
                    <Info className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <div className="font-semibold text-amber-900 text-sm mb-2">Total Onboarding Cost: €{totalOnboardingCost.toFixed(2)}</div>
                      <div className="space-y-1 text-xs text-amber-800">
                        <div>• Internal Training (employee): €{internalTrainingCost.toFixed(0)}</div>
                        <div>• Internal Trainer: €{internalTrainerCost.toFixed(0)}</div>
                        <div>• External Training: €{externalTrainingCostValue.toFixed(0)}</div>
                        <div>• Onboarding Process: €{onboardingProcessCost.toFixed(0)}</div>
                        <div>• Systems Update: €{systemsUpdateCost.toFixed(0)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cost Breakdown */}
              <div>
                <h3 className="text-lg font-medium text-slate-800 mb-4">Cost Breakdown</h3>
                
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                  <p className="text-sm text-slate-700">
                    <strong>Pricing Notes:</strong> Exit Interview = 3 hours at €30/hour HR rate (€90). Knowledge Transfer = 5 days of handover work at 50% productivity.
                  </p>
                </div>
                
                {/* Direct Costs */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-md font-semibold text-slate-700">Direct Costs</h4>
                    <div className="text-lg font-bold text-slate-800">€{totalDirectCosts.toFixed(2)}</div>
                  </div>
                  <p className="text-xs text-slate-600 mb-4">Measurable, out-of-pocket expenses that directly impact the budget</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <CostCard
                      title="1. Separation Costs"
                      amount={totalSeparationCost}
                      color="border-red-400"
                      info="Exit Interview: 3 hours of HR time at €30/hour = €90. Knowledge Transfer: 5 days of handover work at 50% productivity (departing employee works half capacity during handover)."
                      items={[
                        { label: 'Notice Period Pay', value: noticePeriodCost },
                        ...(gardenLeaveCost > 0 ? [{ label: 'Garden Leave', value: gardenLeaveCost }] : []),
                        ...(severanceCost > 0 ? [{ label: 'Severance Pay', value: severanceCost }] : []),
                        { label: 'Exit Interview', value: exitInterviewCost },
                        { label: 'Knowledge Transfer', value: knowledgeTransferCost }
                      ]}
                    />
                    <CostCard
                      title="2. Recruitment Costs"
                      amount={totalRecruitmentCost}
                      color="border-orange-400"
                      items={[
                        { label: 'Job Ad', value: jobPostingCost },
                        ...(recruiterFee > 0 ? [{ label: 'External Recruiter Fee', value: recruiterFee }] : []),
                        { label: 'HR Time', value: hrRecruitmentCost },
                        { label: 'Manager Time', value: managerRecruitmentCost },
                        { label: 'Assessments', value: assessmentsFee }
                      ]}
                    />
                    <CostCard
                      title="3. Onboarding & Training"
                      amount={totalOnboardingCost}
                      color="border-amber-400"
                      info="Internal Training: employee hours × hourly rate + trainer hours × €30/h. External Training: direct cost. Onboarding Process: days × (employee + manager at 1.5×) daily salary. Systems Update: €500 fixed."
                      items={[
                        { label: 'Internal Training (employee)', value: internalTrainingCost },
                        { label: 'Internal Trainer', value: internalTrainerCost },
                        { label: 'External Training', value: externalTrainingCostValue },
                        { label: 'Onboarding Process', value: onboardingProcessCost },
                        { label: 'Systems Update', value: systemsUpdateCost }
                      ]}
                    />
                  </div>
                </div>

                {/* Indirect Costs */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-md font-semibold text-slate-700">Indirect Costs - Estimated (€)</h4>
                    <div className="text-lg font-bold text-purple-600">€{totalIndirectCosts.toFixed(2)}</div>
                  </div>
                  <p className="text-xs text-slate-600 mb-4">Hidden costs related to lost productivity and knowledge that are harder to measure but significantly impact business performance</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <CostCard
                      title="4. Vacancy Costs"
                      amount={vacancyCost}
                      color="border-blue-400"
                      info={`Calculated as: Vacancy Days × Daily Salary × 15% team productivity loss × ${teamSize} team members. Team size by level: Entry=2, Mid=3, Senior/Leadership=5.`}
                      items={[
                        { label: `Team Productivity Loss (${teamSize} members)`, value: vacancyCost }
                      ]}
                    />
                    <CostCard
                      title="5. Productivity Ramp-Up"
                      amount={rampUpCost}
                      color="border-indigo-400"
                      info="Calculated as: Ramp Days × Daily Salary × Productivity Loss %. New hires start at reduced productivity (Entry: 80%, Mid: 50%, Senior: 30%, Leadership: 20%) and gradually reach full output."
                      items={[
                        { label: 'Reduced Output', value: rampUpCost }
                      ]}
                    />
                    <CostCard
                      title="6. Knowledge Loss"
                      amount={knowledgeLossCost}
                      color="border-purple-400"
                      info="Calculated as: Annual Salary × 10% × Position Multiplier (Entry: 0.5×, Mid: 1×, Senior: 1.5×, Leadership: 2×). Estimates the value of institutional knowledge, relationships, and expertise lost when an employee leaves."
                      items={[
                        { label: 'Institutional Knowledge', value: knowledgeLossCost }
                      ]}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Summary */}
            <div className="lg:col-span-1">
              <div className="sticky top-8 space-y-4">
                <div className="bg-gradient-to-br from-red-600 to-red-700 rounded-lg p-6 text-white shadow-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg font-bold">€</span>
                    <div className="text-xs uppercase tracking-wider opacity-90">Total Turnover Cost per Employee</div>
                  </div>
                  <div className="text-4xl font-bold mb-2">€{totalCostPerTurnover.toFixed(2)}</div>
                  <div className="text-sm opacity-90 mb-4">
                    {costAsPercentOfSalary.toFixed(0)}% of annual salary
                  </div>
                  <div className="border-t border-red-400 pt-3 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="opacity-80">Direct Costs</span>
                      <span className="font-semibold">€{totalDirectCosts.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="opacity-80">Indirect Costs</span>
                      <span className="font-semibold">€{totalIndirectCosts.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-5 border border-slate-200">
                  <h4 className="font-semibold text-slate-800 mb-3 text-sm uppercase tracking-wider">
                    Cost Analysis
                  </h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between py-2 border-b border-slate-200">
                      <span className="text-slate-600">Direct Costs</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {totalCostPerTurnover > 0 ? ((totalDirectCosts / totalCostPerTurnover) * 100).toFixed(0) : 0}%
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-200">
                      <span className="text-slate-600">Indirect Costs</span>
                      <span className="font-mono font-semibold text-purple-600">
                        {totalCostPerTurnover > 0 ? ((totalIndirectCosts / totalCostPerTurnover) * 100).toFixed(0) : 0}%
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-200">
                      <span className="text-slate-600">Monthly Salary</span>
                      <span className="font-mono font-semibold text-slate-800">€{salary.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-200">
                      <span className="text-slate-600">Annual Salary</span>
                      <span className="font-mono font-semibold text-slate-800">€{annualSalary.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-600">Cost Multiplier</span>
                      <span className="font-mono font-semibold text-red-600">
                        {annualSalary > 0 ? (totalCostPerTurnover / annualSalary).toFixed(2) : '0.00'}x
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                  <div className="text-xs text-slate-600 mb-2 uppercase tracking-wider">Total Timeline</div>
                  <div className="space-y-1 text-sm text-slate-700">
                    <div>• Vacancy: {vacancyDays} days</div>
                    <div>• Training: {trainingDays} days</div>
                    <div>• Full productivity: {productivityRampDays} days</div>
                    <div className="pt-2 border-t border-slate-300 font-semibold">
                      Total: {parseInt(vacancyDays) + parseInt(trainingDays) + parseInt(productivityRampDays)} days
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-xs text-blue-700 mb-2 uppercase tracking-wider font-semibold">
                    💡 Key Insight
                  </div>
                  <div className="text-xs text-blue-800">
                    <strong>{totalCostPerTurnover > 0 ? ((totalIndirectCosts / totalCostPerTurnover) * 100).toFixed(0) : 0}%</strong> of turnover costs are indirect and often overlooked. 
                    These hidden costs (lost productivity, knowledge drain, team disruption) significantly impact business performance beyond the direct financial expenses.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs text-slate-500 text-center">
              Estimates based on {COUNTRIES[country].name} labor regulations and industry benchmarks for {posData.name} positions. 
              Actual costs may vary based on company-specific factors. 
              Use this tool to justify retention initiatives and strategic HR investments.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
