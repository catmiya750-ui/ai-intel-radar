import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Briefcase, TrendingUp, BarChart3 } from 'lucide-react';
import { COPY, TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';
import StartupsTab from './StartupsTab';
import LayoffsHiringTab from './LayoffsHiringTab';

export default function MarketTab({
  settings,
  xRuntime,
  density,
  onChangeDensity,
  selectedStartup,
  onSelectStartup,
  searchQuery,
  onSearchChange,
  bookmarkedUrls,
  onToggleBookmark,
  onSaveCustomStartup,
  onAddCustomPortal,
  onOpenSettings,
  hiringData,
  isRefreshing,
  monthlyReport,
  isGeneratingMonthly,
  monthlyReportError,
  onGenerateMonthlyReport,
  userSkills = [],
  targetProfile = {},
  marketSkillStats = [],
  totalTargetJobs = 0,
  isBaselineWeek = true,
  onJobsSynced,
  onAddMissingSkill,
}) {
  const [subView, setSubView] = useState('jobs'); // 'jobs' | 'radar'

  const topDemandSkills = useMemo(() => {
    return [...marketSkillStats]
      .filter((s) => s.jobsWithSkill > 0)
      .sort((a, b) => b.jobsWithSkill - a.jobsWithSkill)
      .slice(0, 8);
  }, [marketSkillStats]);

  const topLeader = topDemandSkills[0];
  const risingSkills = useMemo(
    () =>
      [...marketSkillStats]
        .filter((s) => s.momentum > 0 && s.jobsWithSkill > 0)
        .sort((a, b) => b.momentum - a.momentum)
        .slice(0, 3),
    [marketSkillStats]
  );

  return (
    <div className="space-y-5">
      {/* What Changed This Month + Demand Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                What Changed This Month
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {totalTargetJobs > 0 ? (
                <>
                  Scanned <strong className="tabular-nums text-[var(--text-primary)]">{totalTargetJobs}</strong>{' '}
                  {targetProfile?.targetRole || 'tech'} openings.{' '}
                  {topLeader
                    ? `${topLeader.name} is requested most often (${topLeader.jobsWithSkill} jobs, ${topLeader.demand}%).`
                    : ''}{' '}
                  {risingSkills.length > 0
                    ? `Fastest rising: ${risingSkills.map((r) => `${r.name} (+${r.momentum}%)`).join(', ')}.`
                    : ''}
                </>
              ) : (
                'Sync Company Job Boards below to scan live role requirements and build your personal skill demand baseline.'
              )}
            </p>
          </div>
          {isBaselineWeek && totalTargetJobs > 0 && (
            <div className="text-[11px] text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-2">
              Baseline week: momentum compares trailing 7-day vs. prior 23-day article mentions until 7+ days of job snapshots accumulate.
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Skills Requested in Live Jobs
              </h2>
            </div>
            {topLeader && (
              <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                {topLeader.jobsWithSkill} jobs ask for {topLeader.name}
                {topLeader.momentum !== 0
                  ? ` (${topLeader.momentum > 0 ? '+' : ''}${topLeader.momentum}%)`
                  : ''}
              </span>
            )}
          </div>

          {topDemandSkills.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-[var(--text-muted)]">
              Sync Company Job Boards below to populate skill demand.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topDemandSkills}
                  layout="vertical"
                  margin={{ left: 10, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
                  <XAxis type="number" stroke="var(--text-muted)" fontSize={11} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="var(--text-secondary)"
                    fontSize={11}
                    width={120}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Bar
                    dataKey="jobsWithSkill"
                    name="Jobs"
                    fill="var(--accent-primary)"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubView('jobs')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer transition-colors"
            style={
              subView === 'jobs'
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Briefcase className="h-3.5 w-3.5" />
            {COPY.companyJobBoards} &amp; Startups
            <InfoTooltip text={TOOLTIPS.companyJobBoards} />
          </button>

          <button
            type="button"
            onClick={() => setSubView('radar')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer transition-colors"
            style={
              subView === 'radar'
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Hiring &amp; Layoff Radar
          </button>
        </div>
      </div>

      {subView === 'jobs' ? (
        <StartupsTab
          settings={settings}
          xRuntime={xRuntime}
          density={density}
          onChangeDensity={onChangeDensity}
          selectedStartup={selectedStartup}
          onSelectStartup={onSelectStartup}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          bookmarkedUrls={bookmarkedUrls}
          onToggleBookmark={onToggleBookmark}
          onSaveCustomStartup={onSaveCustomStartup}
          onAddCustomPortal={onAddCustomPortal}
          onOpenSettings={onOpenSettings}
          defaultSubView="jobs"
          userSkills={userSkills}
          targetProfile={targetProfile}
          onJobsSynced={onJobsSynced}
          onAddMissingSkill={onAddMissingSkill}
        />
      ) : (
        <LayoffsHiringTab
          hiringData={hiringData}
          isLoading={isRefreshing}
          monthlyReport={monthlyReport}
          isGeneratingReport={isGeneratingMonthly}
          reportError={monthlyReportError}
          onGenerateReport={onGenerateMonthlyReport}
          onOpenSettings={onOpenSettings}
          searchQuery={searchQuery}
        />
      )}
    </div>
  );
}
