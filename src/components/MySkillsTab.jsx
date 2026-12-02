import { useMemo, useState } from 'react';
import {
  Layers,
  Plus,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Edit3,
  X,
  ExternalLink,
  Target,
  Sparkles,
  TrendingUp,
  Clock,
  Briefcase,
} from 'lucide-react';
import {
  SKILL_CATEGORIES,
  SKILL_TAXONOMY,
  matchSkillsFromText,
} from '../data/skillTaxonomy';
import { SKILL_LEVEL_LABELS, TOOLTIPS } from '../constants/copy';
import InfoTooltip from './InfoTooltip';

const ROLE_PRESETS = [
  'AI / ML Engineer',
  'Data Engineer',
  'Cloud Engineer',
  'Full-Stack AI Engineer',
  'Backend Engineer',
];

const CITY_PRESETS = ['Bengaluru', 'Chennai', 'Hyderabad', 'Pune', 'Mumbai', 'Remote'];
const EXP_OPTIONS = ['Intern / Fresher', '0–2 yrs', '2–5 yrs', '5+ yrs'];

export function isSkillStale(lastPracticedIso) {
  if (!lastPracticedIso) return false;
  const ms = Date.parse(lastPracticedIso);
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms > 90 * 24 * 3600 * 1000;
}

function daysSince(iso) {
  const ms = Date.parse(iso || '');
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor((Date.now() - ms) / (24 * 3600 * 1000)));
}

export default function MySkillsTab({
  skills = [],
  learningLogs = [],
  marketSkillStats = [],
  targetProfile,
  onUpdateTargetProfile,
  onSaveSkill,
  onSaveManySkills,
  onDeleteSkill,
}) {
  const [detailSkillId, setDetailSkillId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState(null);

  // Add/Edit skill form state
  const [pickerSearch, setPickerSearch] = useState('');
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState(SKILL_CATEGORIES[0]);
  const [skillLevel, setSkillLevel] = useState(1);
  const [targetLevel, setTargetLevel] = useState(3);
  const [lastPracticed, setLastPracticed] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [evidence, setEvidence] = useState([]);
  const [evType, setEvType] = useState('project');
  const [evTitle, setEvTitle] = useState('');
  const [evUrl, setEvUrl] = useState('');
  const [evHours, setEvHours] = useState('');

  // Resume importer state
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeText, setResumeText] = useState('');
  const [matchedDrafts, setMatchedDrafts] = useState([]);

  const filteredSkills = useMemo(() => {
    if (categoryFilter === 'All') return skills;
    return skills.filter((s) => s.category === categoryFilter);
  }, [skills, categoryFilter]);

  const taxonomySuggestions = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const existingIds = new Set(skills.map((s) => s.id));
    return SKILL_TAXONOMY.filter((t) => {
      if (!editingSkill && existingIds.has(t.id)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.aliases.some((a) => a.includes(q))
      );
    }).slice(0, 12);
  }, [pickerSearch, skills, editingSkill]);

  const openAddModal = () => {
    setEditingSkill(null);
    setPickerSearch('');
    setSkillName('');
    setSkillCategory(SKILL_CATEGORIES[0]);
    setSkillLevel(1);
    setTargetLevel(3);
    setLastPracticed(new Date().toISOString().slice(0, 10));
    setEvidence([]);
    setModalOpen(true);
  };

  const openEditModal = (skill) => {
    setEditingSkill(skill);
    setPickerSearch('');
    setSkillName(skill.name);
    setSkillCategory(skill.category || SKILL_CATEGORIES[0]);
    setSkillLevel(skill.level ?? 1);
    setTargetLevel(skill.targetLevel ?? 3);
    setLastPracticed(
      (skill.lastPracticed || new Date().toISOString()).slice(0, 10)
    );
    setEvidence(Array.isArray(skill.evidence) ? skill.evidence : []);
    setModalOpen(true);
  };

  const handleAddEvidence = () => {
    if (!evTitle.trim()) return;
    setEvidence((prev) => [
      ...prev,
      {
        type: evType,
        title: evTitle.trim(),
        url: evUrl.trim() || null,
        hours: Number(evHours) || null,
      },
    ]);
    setEvTitle('');
    setEvUrl('');
    setEvHours('');
  };

  const handleSubmitSkill = async (e) => {
    e.preventDefault();
    const cleanName = skillName.trim();
    if (!cleanName) return;

    const taxonomyMatch = SKILL_TAXONOMY.find(
      (t) => t.name.toLowerCase() === cleanName.toLowerCase()
    );
    const id =
      editingSkill?.id ||
      taxonomyMatch?.id ||
      cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    await onSaveSkill?.({
      id,
      name: cleanName,
      category: skillCategory,
      level: Number(skillLevel),
      targetLevel: Math.max(1, Number(targetLevel)),
      lastPracticed: lastPracticed
        ? new Date(lastPracticed).toISOString()
        : new Date().toISOString(),
      evidence,
      updatedAt: new Date().toISOString(),
    });
    setModalOpen(false);
  };

  const handleScanResume = () => {
    const matches = matchSkillsFromText(resumeText);
    const existingMap = new Map(skills.map((s) => [s.id, s]));
    setMatchedDrafts(
      matches.map((m) => ({
        ...m,
        selected: !existingMap.has(m.id),
        alreadyTracked: existingMap.has(m.id),
        level: existingMap.get(m.id)?.level ?? 2,
      }))
    );
  };

  const handleImportSelectedResumeSkills = async () => {
    const toSave = matchedDrafts
      .filter((d) => d.selected)
      .map((d) => ({
        id: d.id,
        name: d.name,
        category: d.category,
        level: Number(d.level),
        targetLevel: Math.max(Number(d.level) + 1, 3),
        lastPracticed: new Date().toISOString(),
        evidence: [
          {
            type: 'work',
            title: 'Imported from resume',
            url: null,
            hours: null,
          },
        ],
        updatedAt: new Date().toISOString(),
      }));
    if (toSave.length > 0) {
      await onSaveManySkills?.(toSave);
    }
    setResumeOpen(false);
    setResumeText('');
    setMatchedDrafts([]);
  };

  return (
    <div className="space-y-6">
      {/* Target Career Profile Banner */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center border border-[var(--border-subtle)]"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Target className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                My Skills &amp; Target Profile
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Track where you stand today across 0–4 skill levels, proof, and practice recency.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Import from Resume
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Skill
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Target Role
            </label>
            <input
              type="text"
              list="nous-role-presets"
              value={targetProfile?.targetRole || ''}
              onChange={(e) =>
                onUpdateTargetProfile?.({
                  ...targetProfile,
                  targetRole: e.target.value,
                })
              }
              placeholder="e.g., Data Engineer"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <datalist id="nous-role-presets">
              {ROLE_PRESETS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Target City / Mode
            </label>
            <input
              type="text"
              list="nous-city-presets"
              value={targetProfile?.targetCity || ''}
              onChange={(e) =>
                onUpdateTargetProfile?.({
                  ...targetProfile,
                  targetCity: e.target.value,
                })
              }
              placeholder="e.g., Bengaluru or Remote"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <datalist id="nous-city-presets">
              {CITY_PRESETS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Experience Level
            </label>
            <select
              value={targetProfile?.experienceLevel || '2–5 yrs'}
              onChange={(e) =>
                onUpdateTargetProfile?.({
                  ...targetProfile,
                  experienceLevel: e.target.value,
                })
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {EXP_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Category Filter Pills */}
      {skills.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap">
          {['All', ...SKILL_CATEGORIES].map((cat) => {
            const count =
              cat === 'All'
                ? skills.length
                : skills.filter((s) => s.category === cat).length;
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium border tabular-nums shrink-0 cursor-pointer transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent-primary)',
                        color: 'var(--text-primary)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Skill Cards Grid or Designed Empty State */}
      {skills.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-10 text-center space-y-4">
          <Layers className="h-9 w-9 mx-auto text-[var(--text-muted)]" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              No skills tracked yet
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              Add your first skill or paste your resume to see where you stand.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add First Skill
            </button>
            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Paste Resume
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSkills.map((skill) => {
            const levelMeta =
              SKILL_LEVEL_LABELS[skill.level ?? 0] || SKILL_LEVEL_LABELS[0];
            const targetMeta =
              SKILL_LEVEL_LABELS[skill.targetLevel ?? 3] || SKILL_LEVEL_LABELS[3];
            const hasProof = (skill.evidence || []).length > 0;
            const stale = isSkillStale(skill.lastPracticed);
            const practicedDays = daysSince(skill.lastPracticed);

            return (
              <div
                key={skill.id}
                onClick={() => setDetailSkillId(skill.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetailSkillId(skill.id);
                  }
                }}
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] p-4 flex flex-col justify-between gap-3.5 transition-colors cursor-pointer text-left"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {skill.name}
                      </h3>
                      <span className="inline-block mt-1 text-[11px] px-2 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]">
                        {skill.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(skill);
                        }}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                        aria-label={`Edit ${skill.name}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSkill?.(skill.id);
                        }}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                        aria-label={`Delete ${skill.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 0–4 Level Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-primary)]">
                        Level {skill.level ?? 0}/4 · {levelMeta.label}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        Goal: {skill.targetLevel ?? 3} ({targetMeta.label})
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[0, 1, 2, 3, 4].map((step) => {
                        const filled = step <= (skill.level ?? 0);
                        const isTarget = step === (skill.targetLevel ?? 3);
                        return (
                          <div
                            key={step}
                            className="h-2 rounded-full transition-colors"
                            style={{
                              backgroundColor: filled
                                ? 'var(--accent-primary)'
                                : isTarget
                                ? 'var(--accent-soft)'
                                : 'var(--bg-surface-elevated)',
                              border: isTarget && !filled ? '1px dashed var(--accent-primary)' : 'none',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Status Badges */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {hasProof && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="h-3 w-3" />
                        Proof added ({skill.evidence.length})
                        <InfoTooltip text={TOOLTIPS.proofAdded} />
                      </span>
                    )}
                    {stale && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                        <AlertTriangle className="h-3 w-3" />
                        Stale (90+ days)
                        <InfoTooltip text={TOOLTIPS.staleSkill} />
                      </span>
                    )}
                    {practicedDays !== null && !stale && (
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        Practiced {practicedDays === 0 ? 'today' : `${practicedDays}d ago`}
                      </span>
                    )}
                  </div>
                </div>

                {hasProof && (
                  <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1">
                    {skill.evidence.slice(0, 2).map((ev, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]"
                      >
                        <span className="truncate">
                          <strong className="uppercase text-[10px] text-[var(--text-muted)] mr-1">
                            {ev.type}:
                          </strong>
                          {ev.title}
                        </span>
                        {ev.url && (
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Skill Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setModalOpen(false)}
          />
          <form
            onSubmit={handleSubmitSkill}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {editingSkill ? `Edit ${editingSkill.name}` : 'Add Skill'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close skill modal"
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!editingSkill && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search 45+ starter skills (e.g., k8s, postgres, rag)..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {taxonomySuggestions.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSkillName(t.name);
                        setSkillCategory(t.category);
                      }}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-primary)] px-2.5 py-1 text-[11px] text-[var(--text-primary)] cursor-pointer"
                    >
                      + {t.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Skill Name
                </label>
                <input
                  type="text"
                  required
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="e.g., Kubernetes"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Category
                </label>
                <select
                  value={skillCategory}
                  onChange={(e) => setSkillCategory(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  {SKILL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Current Level (0–4)
                </label>
                <select
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  {SKILL_LEVEL_LABELS.map((l) => (
                    <option key={l.level} value={l.level}>
                      {l.level} — {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Target Level (1–4)
                </label>
                <select
                  value={targetLevel}
                  onChange={(e) => setTargetLevel(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  {SKILL_LEVEL_LABELS.slice(1).map((l) => (
                    <option key={l.level} value={l.level}>
                      {l.level} — {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Last Practiced
                </label>
                <input
                  type="date"
                  value={lastPracticed}
                  onChange={(e) => setLastPracticed(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            {/* Evidence List */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Proof &amp; Evidence
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={evType}
                  onChange={(e) => setEvType(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="project">Project</option>
                  <option value="course">Course</option>
                  <option value="work">Work</option>
                  <option value="note">Note</option>
                </select>
                <input
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Project or course title"
                  className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="number"
                  min={0}
                  value={evHours}
                  onChange={(e) => setEvHours(e.target.value)}
                  placeholder="Hours"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={evUrl}
                  onChange={(e) => setEvUrl(e.target.value)}
                  placeholder="Optional GitHub / certificate URL (https://...)"
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={handleAddEvidence}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  + Attach
                </button>
              </div>
              {evidence.length > 0 && (
                <div className="space-y-1">
                  {evidence.map((ev, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">
                          [{ev.type}]
                        </strong>{' '}
                        {ev.title}
                        {ev.hours ? ` (${ev.hours}h)` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEvidence((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                Save Skill
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Resume Skill Importer Modal */}
      {resumeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setResumeOpen(false)}
          />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Import Skills from Resume
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setResumeOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={6}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume text here (projects, experience, skills section)..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 text-xs text-[var(--text-primary)]"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">
                Matches locally against 45+ AI, Data, Cloud &amp; SWE skills ($0 cost).
              </span>
              <button
                type="button"
                onClick={handleScanResume}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                Find Skills
              </button>
            </div>

            {matchedDrafts.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Matched Skills ({matchedDrafts.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                  {matchedDrafts.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs"
                    >
                      <label className="inline-flex items-center gap-2 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) =>
                            setMatchedDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, selected: e.target.checked } : d
                              )
                            )
                          }
                          className="accent-cyan-500"
                        />
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {item.name}
                        </span>
                      </label>

                      <select
                        value={item.level}
                        onChange={(e) =>
                          setMatchedDrafts((prev) =>
                            prev.map((d, i) =>
                              i === idx
                                ? { ...d, level: Number(e.target.value) }
                                : d
                            )
                          )
                        }
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                      >
                        {SKILL_LEVEL_LABELS.map((l) => (
                          <option key={l.level} value={l.level}>
                            {l.level} · {l.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleImportSelectedResumeSkills}
                    className="rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-primary-fg)',
                    }}
                  >
                    Import Selected ({matchedDrafts.filter((d) => d.selected).length})
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Skill Detail Drawer */}
      {detailSkillId && (() => {
        const activeSkill = skills.find((s) => s.id === detailSkillId);
        if (!activeSkill) return null;
        const marketStat = marketSkillStats.find((m) => m.skillId === activeSkill.id);
        const skillLogs = [...learningLogs]
          .filter((l) => (l.skillIds || []).includes(activeSkill.id))
          .sort((a, b) => Date.parse(b.date || 0) - Date.parse(a.date || 0));
        const evidenceList = activeSkill.evidence || [];
        const canLevelUp = evidenceList.length > 0 && (activeSkill.level ?? 0) < 4;

        return (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setDetailSkillId(null)}
            />
            <aside
              role="dialog"
              aria-label={`${activeSkill.name} details`}
              className="relative z-10 w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-5 overflow-y-auto drawer-scroll-contain space-y-5 animate-drawer-in"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] px-2 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]">
                    {activeSkill.category}
                  </span>
                  <h2 className="text-lg font-bold text-[var(--text-primary)] mt-1.5">
                    {activeSkill.name}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Level {activeSkill.level ?? 0}/4 &middot; Goal {activeSkill.targetLevel ?? 3}/4
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailSkillId(null)}
                  aria-label="Close skill details"
                  className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Market Demand + Level Up */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Briefcase className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  <div className="text-xs">
                    <div className="font-semibold text-[var(--text-primary)]">
                      {marketStat
                        ? `${marketStat.jobsWithSkill} live jobs (${marketStat.demand}%)`
                        : 'No synced job data yet'}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Current market demand for this skill
                    </div>
                  </div>
                </div>

                {canLevelUp && (
                  <button
                    type="button"
                    onClick={() =>
                      onSaveSkill?.({
                        ...activeSkill,
                        level: Math.min(4, (activeSkill.level ?? 0) + 1),
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-primary-fg)',
                    }}
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                    Level up (+1)
                  </button>
                )}
              </div>

              {/* Evidence Links */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Evidence &amp; Proof ({evidenceList.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailSkillId(null);
                      openEditModal(activeSkill);
                    }}
                    className="text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    + Add proof
                  </button>
                </div>
                {evidenceList.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3">
                    Attach a project, course, or work example to unlock 1-click Level up (+1).
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {evidenceList.map((ev, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="uppercase text-[10px] font-semibold text-[var(--text-muted)] mr-1.5">
                            {ev.type}
                          </span>
                          <span className="text-[var(--text-primary)]">{ev.title}</span>
                        </div>
                        {ev.url && (
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${ev.title}`}
                            className="shrink-0 p-1"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Logged Practice Timeline */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Practice Timeline ({skillLogs.length})
                </h3>
                {skillLogs.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3">
                    No journal entries linked to this skill yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {skillLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--text-primary)]">
                            {log.topic}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                            <Clock className="h-3 w-3" />
                            {log.minutesSpent}m &middot; {log.date}
                          </span>
                        </div>
                        {log.note && (
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {log.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        );
      })()}
    </div>
  );
}
