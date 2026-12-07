'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Users, DollarSign, Info } from 'lucide-react';

// 2026 Labor Law Configuration - Verified against official sources
const COUNTRY_CONFIG = {
  EE: {
    name: 'Estonia',
    flag: '🇪🇪',
    // Notice periods based on length of service (employer-initiated)
    noticePeriods: {
      lessThan1Year: 15,    // calendar days
      oneToFiveYears: 30,
      fiveToTenYears: 60,
      overTenYears: 90,
    },
    employeeNoticePeriod: 30, // Employee resignation: always 30 days
    // Severance: 1 month from employer + additional from Unemployment Insurance Fund
    severance: {
      employerPays: 1, // months (always 1 month for redundancy)
      fundPays: { // Additional from Unemployment Insurance Fund
        fiveToTenYears: 1,  // +1 month
        overTenYears: 2,    // +2 months
      }
    }
  },
  LV: {
    name: 'Latvia',
    flag: '🇱🇻',
    // Notice periods
    noticePeriods: {
      standard: 30,         // 1 month for redundancy
      breach: 10,           // 10 days for breach of contract
    },
    employeeNoticePeriod: 30, // Employee resignation: 1 month max
    // Severance based on years of service
    severance: {
      lessThan5Years: 1,    // months
      fiveToTenYears: 2,
      tenToTwentyYears: 3,
      overTwentyYears: 4,
    }
  },
  LT: {
    name: 'Lithuania',
    flag: '🇱🇹',
    // Notice periods (can be doubled/tripled for protected categories)
    noticePeriods: {
      standard: 30,         // 1 month (20 working days)
      lessThanOneYear: 14,  // 2 weeks
    },
    employeeNoticePeriod: 14,         // Employee resignation, <1 year: 2 weeks
    employeeNoticePeriodStandard: 30, // Employee resignation, 1+ years: 1 month (Labour Code Art. 57)
    // Severance based on years of service (Labour Code Art. 57(8), post-2017 reform)
    severance: {
      lessThanOneYear: 0.5, // half month
      standard: 2,          // flat 2 months for any tenure of 1+ years - no further scaling by seniority
    },
    // Long-Term Employment Benefits Fund pays additional (if 5+ years continuous)
    fundPays: {
      fiveToTenYears: 1,
      overTenYears: 2,
    }
  }
};

const POSITION_DEFAULTS = {
  entry: {
    name: 'Entry Level',
    multiplier: 0.5,
    initialProductivity: 0.8,  // New hire starts at 80% productivity
    recruitmentDays: 15,
    trainingDays: 30,
    hrHours: 10,
    managerHours: 15,
    productivityRampDays: 30,
    vacancyDays: 10
  },
  mid: {
    name: 'Mid Level',
    multiplier: 1.0,
    initialProductivity: 0.5,
    recruitmentDays: 30,
    trainingDays: 60,
    hrHours: 15,
    managerHours: 20,
    productivityRampDays: 60,
    vacancyDays: 30
  },
  senior: {
    name: 'Senior',
    multiplier: 1.5,
    initialProductivity: 0.3,
    recruitmentDays: 60,
    trainingDays: 60,
    hrHours: 25,
    managerHours: 30,
    productivityRampDays: 90,
    vacancyDays: 60
  },
  leadership: {
    name: 'Leadership',
    multiplier: 2.0,
    initialProductivity: 0.2,
    recruitmentDays: 90,
    trainingDays: 90,
    hrHours: 40,
    managerHours: 40,
    productivityRampDays: 120,
    vacancyDays: 90
  }
};

const HR_HOURLY_RATE = 30; // EUR - Standard HR hourly rate
const WORKING_DAYS_PER_YEAR = 252; // More accurate: 365 - 104 weekends - ~9 holidays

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
  const [hrHoursPerHire, setHrHoursPerHire] = useState('15');
  const [managerHoursPerHire, setManagerHoursPerHire] = useState('20');

  const countryConfig = COUNTRY_CONFIG[country];
  const positionConfig = POSITION_DEFAULTS[position];

  // Update defaults when position changes
  useEffect(() => {
    setRecruitmentDays(positionConfig.recruitmentDays.toString());
    setTrainingDays(positionConfig.trainingDays.toString());
    setHrHoursPerHire(positionConfig.hrHours.toString());
    setManagerHoursPerHire(positionConfig.managerHours.toString());
    setProductivityRampDays(positionConfig.productivityRampDays.toString());
    setVacancyDays(positionConfig.vacancyDays.toString());
  }, [position, positionConfig]);

  // Calculate notice period based on country and years of service
  const getNoticePeriod = useCallback((years) => {
    if (terminationType === 'employee') {
      // Employee resignation. Lithuania's notice extends from 2 weeks to
      // 1 month once the employee has completed a year of service (the same
      // escalation Art. 57 applies to employer notice); Estonia and Latvia
      // use a flat period regardless of tenure.
      if (country === 'LT') {
        return years < 1
          ? countryConfig.employeeNoticePeriod
          : countryConfig.employeeNoticePeriodStandard;
      }
      return countryConfig.employeeNoticePeriod;
    }
    
    // Employer-initiated termination
    if (country === 'EE') {
      if (years < 1) return countryConfig.noticePeriods.lessThan1Year;
      if (years < 5) return countryConfig.noticePeriods.oneToFiveYears;
      if (years < 10) return countryConfig.noticePeriods.fiveToTenYears;
      return countryConfig.noticePeriods.overTenYears;
    }
    if (country === 'LV') {
      return terminationType === 'employer' 
        ? countryConfig.noticePeriods.breach 
        : countryConfig.noticePeriods.standard;
    }
    if (country === 'LT') {
      return years < 1 
        ? countryConfig.noticePeriods.lessThanOneYear 
        : countryConfig.noticePeriods.standard;
    }
    return 30;
  }, [country, countryConfig, terminationType]);

  // Calculate severance based on country and years of service
  const getSeveranceMonths = useCallback((years, salary) => {
    if (terminationType === 'employee' || terminationType === 'employer') {
      return { employer: 0, fund: 0, total: 0 };
    }
    
    // Redundancy - statutory severance applies
    if (country === 'EE') {
      const employerPays = countryConfig.severance.employerPays;
      let fundPays = 0;
      if (years >= 10) {
        fundPays = countryConfig.severance.fundPays.overTenYears;
      } else if (years >= 5) {
        fundPays = countryConfig.severance.fundPays.fiveToTenYears;
      }
      return { employer: employerPays, fund: fundPays, total: employerPays + fundPays };
    }
    
    if (country === 'LV') {
      let months = countryConfig.severance.lessThan5Years;
      if (years >= 20) months = countryConfig.severance.overTwentyYears;
      else if (years >= 10) months = countryConfig.severance.tenToTwentyYears;
      else if (years >= 5) months = countryConfig.severance.fiveToTenYears;
      return { employer: months, fund: 0, total: months };
    }
    
    if (country === 'LT') {
      // Labour Code Art. 57(8): flat severance of 2 months for any tenure of
      // 1+ years - there is no additional tier for longer service.
      const months = years < 1
        ? countryConfig.severance.lessThanOneYear
        : countryConfig.severance.standard;
      
      // Long-Term Employment Benefits Fund (if 5+ years)
      let fundPays = 0;
      if (years >= 10) {
        fundPays = countryConfig.fundPays.overTenYears;
      } else if (years >= 5) {
        fundPays = countryConfig.fundPays.fiveToTenYears;
      }
      return { employer: months, fund: fundPays, total: months + fundPays };
    }
    
    return { employer: 0, fund: 0, total: 0 };
  }, [country, countryConfig, terminationType]);

  // Memoized calculations
  const calculations = useMemo(() => {
    const salary = parseFloat(monthlySalary) || 0;
    const annualSalary = salary * 12;
    const dailySalary = annualSalary / WORKING_DAYS_PER_YEAR;
    const years = parseFloat(yearsOfService) || 0;

    // Notice period (in calendar days)
    const noticePeriodDays = getNoticePeriod(years);
    // Convert calendar days to working days (~5/7)
    const noticePeriodWorkingDays = Math.round(noticePeriodDays * 5 / 7);
    const noticePeriodCost = terminationType === 'employee' 
      ? 0  // Employee pays their own notice by working
      : noticePeriodWorkingDays * dailySalary;

    // Garden leave
    const gardenLeaveCost = hasGardenLeave 
      ? (parseFloat(gardenLeaveMonths) || 0) * salary 
      : 0;

    // Severance
    const severanceData = getSeveranceMonths(years, salary);
    const severanceCost = severanceData.total * salary;
    const employerSeverance = severanceData.employer * salary;
    const fundSeverance = severanceData.fund * salary;

    // Exit costs
    const exitInterviewHours = 3;
    const exitInterviewCost = exitInterviewHours * HR_HOURLY_RATE;
    const knowledgeTransferDays = 5;
    const knowledgeTransferCost = knowledgeTransferDays * dailySalary * 0.5;

    const totalSeparationCost = noticePeriodCost + gardenLeaveCost + severanceCost + 
                                 exitInterviewCost + knowledgeTransferCost;

    // Recruitment costs
    const jobPostingCost = useJobBoard ? (parseFloat(jobBoardCost) || 0) : 0;
    const recruiterFee = useOutsourcedRecruiter ? (parseFloat(recruiterFeeAmount) || 0) : 0;
    const assessmentsFee = useAssessments ? (parseFloat(assessmentCost) || 0) : 0;
    const hrRecruitmentCost = (parseFloat(hrHoursPerHire) || 0) * HR_HOURLY_RATE;
    
    // Manager hourly rate (assume 1.5x employee salary)
    const managerMonthlySalary = salary * 1.5;
    const managerHourlyRate = managerMonthlySalary / 168;
    const managerRecruitmentCost = (parseFloat(managerHoursPerHire) || 0) * managerHourlyRate;
    
    const totalRecruitmentCost = jobPostingCost + recruiterFee + assessmentsFee + 
                                  hrRecruitmentCost + managerRecruitmentCost;

    // Vacancy costs
    const vacancyDaysNum = parseFloat(vacancyDays) || 0;
    const teamProductivityLoss = 0.15; // 15% team productivity loss
    const avgTeamSize = 5;
    const vacancyCost = vacancyDaysNum * dailySalary * teamProductivityLoss * avgTeamSize;

    // Onboarding costs
    const onboardingAdminCost = 500;
    const trainingDaysNum = parseFloat(trainingDays) || 0;
    const formalTrainingCost = trainingDaysNum * dailySalary * 0.3;
    const trainerCost = trainingDaysNum * dailySalary * 0.5 * 1.2;
    const totalOnboardingCost = onboardingAdminCost + formalTrainingCost + trainerCost;

    // Productivity ramp-up: productivity climbs roughly linearly from the
    // starting level to 100%, so the average shortfall over the ramp period
    // is half the initial gap - not the full gap sustained for every day of it.
    const rampDaysNum = parseFloat(productivityRampDays) || 0;
    const productivityLoss = 1 - positionConfig.initialProductivity;
    const averageProductivityLoss = productivityLoss / 2;
    const rampUpCost = rampDaysNum * dailySalary * averageProductivityLoss;

    // Knowledge loss (estimated)
    const knowledgeLossCost = annualSalary * 0.1 * positionConfig.multiplier;

    // Totals
    const totalDirectCosts = totalSeparationCost + totalRecruitmentCost + totalOnboardingCost;
    const totalIndirectCosts = vacancyCost + rampUpCost + knowledgeLossCost;
    const totalCostPerTurnover = totalDirectCosts + totalIndirectCosts;
    const costAsPercentOfSalary = annualSalary > 0 
      ? (totalCostPerTurnover / annualSalary) * 100 
      : 0;

    return {
      salary,
      annualSalary,
      dailySalary,
      years,
      noticePeriodDays,
      noticePeriodCost,
      gardenLeaveCost,
      severanceData,
      severanceCost,
      employerSeverance,
      fundSeverance,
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
      vacancyCost,
      onboardingAdminCost,
      formalTrainingCost,
      trainerCost,
      totalOnboardingCost,
      rampUpCost,
      knowledgeLossCost,
      totalDirectCosts,
      totalIndirectCosts,
      totalCostPerTurnover,
      costAsPercentOfSalary,
    };
  }, [
    monthlySalary, yearsOfService, terminationType, hasGardenLeave, gardenLeaveMonths,
    useOutsourcedRecruiter, recruiterFeeAmount, useJobBoard, jobBoardCost,
    useAssessments, assessmentCost, hrHoursPerHire, managerHoursPerHire,
    vacancyDays, trainingDays, productivityRampDays, positionConfig,
    getNoticePeriod, getSeveranceMonths
  ]);

  const formatCurrency = (value) => {
    return `€${(value || 0).toLocaleString('en-US', { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2 
    })}`;
  };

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
      <div className="text-2xl font-bold text-slate-800 mb-3">{formatCurrency(amount)}</div>
      {items && items.length > 0 && (
        <div className="space-y-1">
          {items.filter(item => item.value > 0).map((item, idx) => (
            <div key={idx} className="flex justify-between text-xs text-slate-600">
              <span>{item.label}</span>
              <span className="font-mono">{formatCurrency(item.value)}</span>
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

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 md:p-10">
          {/* Header */}
          <div className="mb-8 pb-6 border-b border-slate-200">
            <div className="flex items-center gap-3 mb-3">
              <Users className="w-7 h-7 text-red-600" />
              <h1 className="text-3xl font-light text-slate-800">
                Employee Turnover Cost Calculator
              </h1>
            </div>
            <p className="text-slate-600 text-sm">
              Calculate the true cost of losing one employee in {countryConfig.name} (2026 labor law)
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
                      {Object.entries(COUNTRY_CONFIG).map(([code, cfg]) => (
                        <option key={code} value={code}>
                          {cfg.flag} {cfg.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Position Level</label>
                    <select
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      {Object.entries(POSITION_DEFAULTS).map(([key, pos]) => (
                        <option key={key} value={key}>{pos.name}</option>
                      ))}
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
                      min="0"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                </div>
                {calculations.annualSalary > 0 && (
                  <div className="mt-3 text-sm text-slate-600">
                    Annual Salary: <span className="font-semibold text-slate-800">
                      {formatCurrency(calculations.annualSalary)}
                    </span>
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
                      {[
                        { value: 'employee', label: 'Employee Initiated', desc: 'Resignation' },
                        { value: 'employer', label: 'Employer Initiated', desc: 'Performance/Conduct' },
                        { value: 'redundancy', label: 'Redundancy', desc: 'Position elimination' },
                      ].map(({ value, label, desc }) => (
                        <button
                          key={value}
                          onClick={() => setTerminationType(value)}
                          className={`px-4 py-3 rounded-lg border-2 text-left transition-all ${
                            terminationType === value 
                              ? 'border-red-600 bg-red-50' 
                              : 'border-slate-300 bg-white hover:border-slate-400'
                          }`}
                        >
                          <div className={`text-sm font-medium ${
                            terminationType === value ? 'text-red-700' : 'text-slate-700'
                          }`}>
                            {label}
                          </div>
                          <div className="text-xs text-slate-500">{desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Years of Service
                        <InfoTooltip text="Length of employment affects notice period and severance calculations" />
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
                        Garden Leave
                        <InfoTooltip text="Period when employee is paid but not required to work (common for senior roles with non-compete)" />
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

                  {/* Notice Period Info */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start gap-2">
                      <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-blue-900 text-sm mb-1">
                          Notice Period: {calculations.noticePeriodDays} calendar days
                        </div>
                        <div className="text-xs text-blue-800">
                          {country === 'EE' && (
                            <>
                              Estonia: {calculations.years < 1 ? '15 days' : 
                                calculations.years < 5 ? '30 days' : 
                                calculations.years < 10 ? '60 days' : '90 days'} based on {calculations.years.toFixed(1)} years of service
                              {terminationType === 'employee' && ' (employee resignation: always 30 days)'}
                            </>
                          )}
                          {country === 'LV' && 'Latvia: 1 month standard notice (10 days for breach of contract)'}
                          {country === 'LT' && `Lithuania: ${calculations.years < 1 ? '2 weeks' : '1 month'} standard notice`}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Severance Info */}
                  {calculations.severanceCost > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <div className="flex items-start gap-2">
                        <Info className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-amber-900 text-sm mb-1">
                            Severance Pay Required: {formatCurrency(calculations.severanceCost)}
                          </div>
                          <div className="text-xs text-amber-800">
                            {country === 'EE' && (
                              <>
                                Estonia: {calculations.severanceData.employer} month{calculations.severanceData.employer !== 1 ? 's' : ''} from employer ({formatCurrency(calculations.employerSeverance)})
                                {calculations.severanceData.fund > 0 && (
                                  <> + {calculations.severanceData.fund} month{calculations.severanceData.fund !== 1 ? 's' : ''} from Unemployment Insurance Fund ({formatCurrency(calculations.fundSeverance)})</>
                                )}
                              </>
                            )}
                            {country === 'LV' && (
                              <>Latvia: {calculations.severanceData.total} month{calculations.severanceData.total !== 1 ? 's' : ''} based on {calculations.years.toFixed(1)} years of service</>
                            )}
                            {country === 'LT' && (
                              <>
                                Lithuania: {calculations.severanceData.employer} month{calculations.severanceData.employer !== 1 ? 's' : ''} from employer
                                {calculations.severanceData.fund > 0 && (
                                  <> + {calculations.severanceData.fund} month{calculations.severanceData.fund !== 1 ? 's' : ''} from Long-Term Employment Fund</>
                                )}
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
                  {/* Recruiter */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <input
                        type="checkbox"
                        checked={useOutsourcedRecruiter}
                        onChange={(e) => setUseOutsourcedRecruiter(e.target.checked)}
                        className="w-5 h-5 text-red-600 focus:ring-red-500 rounded"
                      />
                      <label className="text-sm font-medium text-slate-700 cursor-pointer" 
                             onClick={() => setUseOutsourcedRecruiter(!useOutsourcedRecruiter)}>
                        Using Outsourced Recruiter
                        <InfoTooltip text="External recruitment agency fee (typically 15-25% of annual salary)" />
                      </label>
                    </div>
                    {useOutsourcedRecruiter && (
                      <div className="pl-7">
                        <label className="block text-sm text-slate-600 mb-2">Recruiter Fee (€)</label>
                        <input
                          type="number"
                          value={recruiterFeeAmount}
                          onChange={(e) => setRecruiterFeeAmount(e.target.value)}
                          placeholder={Math.round(calculations.annualSalary * 0.2).toString()}
                          min="0"
                          className="w-full md:w-64 px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          Typical fee: 15-25% of annual salary (≈{formatCurrency(calculations.annualSalary * 0.2)})
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Job Board */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <input
                        type="checkbox"
                        checked={useJobBoard}
                        onChange={(e) => setUseJobBoard(e.target.checked)}
                        className="w-5 h-5 text-red-600 focus:ring-red-500 rounded"
                      />
                      <label className="text-sm font-medium text-slate-700 cursor-pointer" 
                             onClick={() => setUseJobBoard(!useJobBoard)}>
                        Using Job Board
                        <InfoTooltip text="Cost of posting job ads (CV.ee, CV-Online, LinkedIn, etc.)" />
                      </label>
                    </div>
                    {useJobBoard && (
                      <div className="pl-7">
                        <label className="block text-sm text-slate-600 mb-2">Job Board Cost (€)</label>
                        <input
                          type="number"
                          value={jobBoardCost}
                          onChange={(e) => setJobBoardCost(e.target.value)}
                          placeholder="300"
                          min="0"
                          className="w-full md:w-64 px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                      </div>
                    )}
                  </div>

                  {/* Assessments */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <input
                        type="checkbox"
                        checked={useAssessments}
                        onChange={(e) => setUseAssessments(e.target.checked)}
                        className="w-5 h-5 text-red-600 focus:ring-red-500 rounded"
                      />
                      <label className="text-sm font-medium text-slate-700 cursor-pointer" 
                             onClick={() => setUseAssessments(!useAssessments)}>
                        Using Assessments & Tests
                        <InfoTooltip text="Background checks, technical assessments, personality tests" />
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
                          min="0"
                          className="w-full md:w-64 px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Timeline Settings */}
              <div className="bg-white rounded-lg p-5 border border-slate-200">
                <h3 className="text-lg font-medium text-slate-800 mb-4">Timeline Settings</h3>
                <p className="text-sm text-slate-600 mb-4">
                  Defaults for {positionConfig.name} position. Adjust as needed.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Total Vacancy Days
                      <InfoTooltip text="Days the position remains unfilled" />
                    </label>
                    <input
                      type="number"
                      value={vacancyDays}
                      onChange={(e) => setVacancyDays(e.target.value)}
                      min="0"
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
                      min="0"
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
                      min="0"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      HR Hours per Hire
                      <InfoTooltip text="Total HR time for recruitment process" />
                    </label>
                    <input
                      type="number"
                      value={hrHoursPerHire}
                      onChange={(e) => setHrHoursPerHire(e.target.value)}
                      min="0"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Manager Hours per Hire
                      <InfoTooltip text="Manager time for interviews and decisions" />
                    </label>
                    <input
                      type="number"
                      value={managerHoursPerHire}
                      onChange={(e) => setManagerHoursPerHire(e.target.value)}
                      min="0"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                </div>
              </div>

              {/* Cost Breakdown */}
              <div>
                <h3 className="text-lg font-medium text-slate-800 mb-4">Cost Breakdown</h3>
                
                {/* Direct Costs */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-md font-semibold text-slate-700">Direct Costs</h4>
                    <div className="text-lg font-bold text-slate-800">{formatCurrency(calculations.totalDirectCosts)}</div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <CostCard
                      title="Separation Costs"
                      amount={calculations.totalSeparationCost}
                      color="border-red-400"
                      items={[
                        { label: 'Notice Period', value: calculations.noticePeriodCost },
                        { label: 'Garden Leave', value: calculations.gardenLeaveCost },
                        { label: 'Severance', value: calculations.severanceCost },
                        { label: 'Exit Interview', value: calculations.exitInterviewCost },
                        { label: 'Knowledge Transfer', value: calculations.knowledgeTransferCost },
                      ]}
                    />
                    <CostCard
                      title="Recruitment Costs"
                      amount={calculations.totalRecruitmentCost}
                      color="border-orange-400"
                      items={[
                        { label: 'Job Posting', value: calculations.jobPostingCost },
                        { label: 'Recruiter Fee', value: calculations.recruiterFee },
                        { label: 'Assessments', value: calculations.assessmentsFee },
                        { label: 'HR Time', value: calculations.hrRecruitmentCost },
                        { label: 'Manager Time', value: calculations.managerRecruitmentCost },
                      ]}
                    />
                    <CostCard
                      title="Onboarding & Training"
                      amount={calculations.totalOnboardingCost}
                      color="border-amber-400"
                      items={[
                        { label: 'Admin Setup', value: calculations.onboardingAdminCost },
                        { label: 'Training Time', value: calculations.formalTrainingCost },
                        { label: 'Trainer Cost', value: calculations.trainerCost },
                      ]}
                    />
                  </div>
                </div>

                {/* Indirect Costs */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-md font-semibold text-slate-700">Indirect Costs (Estimated)</h4>
                    <div className="text-lg font-bold text-purple-600">{formatCurrency(calculations.totalIndirectCosts)}</div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <CostCard
                      title="Vacancy Impact"
                      amount={calculations.vacancyCost}
                      color="border-blue-400"
                      info="Team productivity loss during vacancy period"
                    />
                    <CostCard
                      title="Productivity Ramp-Up"
                      amount={calculations.rampUpCost}
                      color="border-indigo-400"
                      info="Reduced output while new hire learns the role"
                    />
                    <CostCard
                      title="Knowledge Loss"
                      amount={calculations.knowledgeLossCost}
                      color="border-purple-400"
                      info="Estimated value of institutional knowledge lost"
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
                    <DollarSign className="w-5 h-5" />
                    <div className="text-xs uppercase tracking-wider opacity-90">Total Turnover Cost</div>
                  </div>
                  <div className="text-4xl font-bold mb-2">{formatCurrency(calculations.totalCostPerTurnover)}</div>
                  <div className="text-sm opacity-90 mb-4">
                    {calculations.costAsPercentOfSalary.toFixed(0)}% of annual salary
                  </div>
                  <div className="border-t border-red-400 pt-3 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="opacity-80">Direct Costs</span>
                      <span className="font-semibold">{formatCurrency(calculations.totalDirectCosts)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="opacity-80">Indirect Costs</span>
                      <span className="font-semibold">{formatCurrency(calculations.totalIndirectCosts)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-5 border border-slate-200">
                  <h4 className="font-semibold text-slate-800 mb-3 text-sm uppercase tracking-wider">
                    Cost Analysis
                  </h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between py-2 border-b border-slate-200">
                      <span className="text-slate-600">Monthly Salary</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatCurrency(calculations.salary)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-200">
                      <span className="text-slate-600">Annual Salary</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatCurrency(calculations.annualSalary)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-600">Cost Multiplier</span>
                      <span className="font-mono font-semibold text-red-600">
                        {calculations.annualSalary > 0 
                          ? (calculations.totalCostPerTurnover / calculations.annualSalary).toFixed(2) 
                          : '0.00'}x
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                  <div className="text-xs text-slate-600 mb-2 uppercase tracking-wider">Timeline Summary</div>
                  <div className="space-y-1 text-sm text-slate-700">
                    <div>• Vacancy: {vacancyDays} days</div>
                    <div>• Training: {trainingDays} days</div>
                    <div>• Full productivity: {productivityRampDays} days</div>
                    <div className="pt-2 border-t border-slate-300 font-semibold">
                      Total: {parseInt(vacancyDays || 0) + parseInt(trainingDays || 0) + parseInt(productivityRampDays || 0)} days
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-xs text-blue-700 mb-2 uppercase tracking-wider font-semibold">
                    💡 Key Insight
                  </div>
                  <div className="text-xs text-blue-800">
                    <strong>
                      {calculations.totalCostPerTurnover > 0 
                        ? ((calculations.totalIndirectCosts / calculations.totalCostPerTurnover) * 100).toFixed(0) 
                        : 0}%
                    </strong> of turnover costs are indirect and often overlooked. 
                    These hidden costs significantly impact business performance.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs text-slate-500 text-center">
              Based on {countryConfig.name} 2026 labor law. 
              {country === 'EE' && ' Notice: 15-90 days based on tenure. Severance: 1 month + Unemployment Fund contribution.'}
              {country === 'LV' && ' Notice: 10 days to 1 month. Severance: 1-4 months based on tenure.'}
              {country === 'LT' && ' Notice: 2 weeks to 1 month. Severance: flat 2 months (0.5 if under 1 year) + Long-Term Fund.'}
              {' '}Actual costs may vary.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
