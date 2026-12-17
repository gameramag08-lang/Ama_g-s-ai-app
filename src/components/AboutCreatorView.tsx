import React, {useState} from 'react';
import {
  BookOpen,
  Compass,
  Edit3,
  Eye,
  GraduationCap,
  MapPin,
  Rocket,
  Save,
  Sparkles,
  UserCheck,
  Volume2,
} from 'lucide-react';
import type {FounderBiography} from '../types/ama';
import {useNarrator} from '../context/NarratorContext';

const BIO_STORAGE_KEY = 'amag_founder_bio_v3';

export const DEFAULT_CREATOR_BIO: FounderBiography = {
  founderName: 'Lucas Amagola',
  school: 'K.S.S.',
  qualifications: '',
  achievements: '',
  personalNote: '',
};

export function loadFounderBio(): FounderBiography {
  if (typeof window === 'undefined') return DEFAULT_CREATOR_BIO;
  try {
    const raw = window.localStorage.getItem(BIO_STORAGE_KEY);
    if (!raw) return DEFAULT_CREATOR_BIO;
    const parsed = JSON.parse(raw) as Partial<FounderBiography>;
    return {
      founderName:
        typeof parsed.founderName === 'string' && parsed.founderName.trim()
          ? parsed.founderName
          : DEFAULT_CREATOR_BIO.founderName,
      school:
        typeof parsed.school === 'string' && parsed.school.trim()
          ? parsed.school
          : DEFAULT_CREATOR_BIO.school,
      qualifications:
        typeof parsed.qualifications === 'string' ? parsed.qualifications : '',
      achievements:
        typeof parsed.achievements === 'string' ? parsed.achievements : '',
      personalNote:
        typeof parsed.personalNote === 'string' ? parsed.personalNote : '',
    };
  } catch {
    return DEFAULT_CREATOR_BIO;
  }
}

export function saveFounderBio(bio: FounderBiography): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BIO_STORAGE_KEY, JSON.stringify(bio));
  } catch {
    // Ignore storage issues
  }
}

const CREATOR_PARAGRAPHS = [
  'Meet Lucas Amagola, the young creator behind AMA_G AI.',
  'Lucas Amagola is a young student from Walvis Bay, Namibia, associated with K.S.S. He has a passion for technology, artificial intelligence, creativity and finding innovative ways to solve everyday problems.',
  'AMA_G AI was created with a vision to make teaching easier, reduce the administrative workload faced by educators and give teachers more time to focus on their learners.',
  'Through this project, Lucas hopes to demonstrate how young innovators can use technology to make a meaningful difference in education.',
  'His vision is to continue improving AMA_G AI and make intelligent educational technology more accessible to teachers.',
];

interface AboutCreatorViewProps {
  compact?: boolean;
  onOpenFullAbout?: () => void;
}

export const AboutCreatorView: React.FC<AboutCreatorViewProps> = ({
  compact = false,
  onOpenFullAbout,
}) => {
  const {speak} = useNarrator();
  const [bio, setBio] = useState<FounderBiography>(loadFounderBio);
  const [editing, setEditing] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const handleSaveBio = (e: React.FormEvent) => {
    e.preventDefault();
    saveFounderBio(bio);
    setEditing(false);
    setSavedMsg('Creator profile updated.');
    window.setTimeout(() => setSavedMsg(''), 2500);
  };

  if (compact) {
    return (
      <section className="glass-obsidian glass-blue-glow rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-medium text-sky-300/90">About the Creator</p>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {bio.founderName} · {bio.school} · Walvis Bay, Namibia
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {CREATOR_PARAGRAPHS[1]} {CREATOR_PARAGRAPHS[2]}
            </p>
          </div>
          {onOpenFullAbout && (
            <button
              type="button"
              onClick={onOpenFullAbout}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-100 hover:bg-zinc-800 hover:border-sky-400/40 transition min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Creator Profile
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-zinc-800 bg-black/45 p-4 space-y-1.5">
            <p className="text-xs font-semibold text-white">The story behind AMA_G AI</p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {CREATOR_PARAGRAPHS[3]}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-black/45 p-4 space-y-1.5">
            <p className="text-xs font-semibold text-white">My vision</p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Make teaching easier, reduce administrative pressure, and give educators more time for their learners.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-black/45 p-4 space-y-1.5">
            <p className="text-xs font-semibold text-white">My mission for education</p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Demonstrate how young innovators can build practical, intelligent technology that supports classrooms daily.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-black/45 p-4 space-y-1.5">
            <p className="text-xs font-semibold text-white">Future ambitions</p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {CREATOR_PARAGRAPHS[4]}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Creator Identity & Story Card */}
      <section className="glass-obsidian glass-blue-glow rounded-3xl p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-medium text-sky-300/90">
              AMA_G AI Creator Profile
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight silver-text-gradient">
              About the Creator
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs sm:text-sm text-zinc-300">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <UserCheck className="w-4 h-4 text-sky-300" />
                {bio.founderName}
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-zinc-300" />
                {bio.school}
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-zinc-300" />
                Walvis Bay, Namibia
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                speak(CREATOR_PARAGRAPHS.join(' '), 'About Lucas Amagola', true, 'creator_story')
              }
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Listen
            </button>
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 min-h-[40px] cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              {editing ? 'Cancel Edit' : 'Edit Details'}
            </button>
          </div>
        </div>

        {/* Official Biography */}
        <div className="rounded-2xl border border-zinc-800 bg-black/50 p-6 sm:p-8 space-y-4">
          {CREATOR_PARAGRAPHS.map((paragraph) => (
            <p
              key={paragraph}
              className="text-sm sm:text-base text-zinc-200 leading-relaxed"
            >
              {paragraph}
            </p>
          ))}
        </div>

        {/* Optional Creator Additions (Empty unless added by owner — zero fabricated details) */}
        {(bio.qualifications || bio.achievements || bio.personalNote) && (
          <div className="rounded-2xl border border-zinc-800 bg-black/45 p-5 space-y-2 text-xs sm:text-sm text-zinc-300">
            {bio.qualifications && (
              <p>
                <span className="text-zinc-400 font-medium">Education &amp; Focus:</span>{' '}
                {bio.qualifications}
              </p>
            )}
            {bio.achievements && (
              <p>
                <span className="text-zinc-400 font-medium">Milestones:</span>{' '}
                {bio.achievements}
              </p>
            )}
            {bio.personalNote && (
              <p className="text-zinc-200 pt-1">{bio.personalNote}</p>
            )}
          </div>
        )}

        {/* Creator Profile Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-obsidian rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-sky-300" />
              <h2 className="text-lg font-bold text-white">The story behind AMA_G AI</h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {bio.founderName} is a young student from Walvis Bay, Namibia, associated with {bio.school}. Inspired by a passion for technology, artificial intelligence, and creativity, he built AMA_G AI to solve practical everyday problems in classrooms.
            </p>
          </div>

          <div className="glass-obsidian rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Eye className="w-5 h-5 text-sky-300" />
              <h2 className="text-lg font-bold text-white">My vision</h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              To make teaching easier, reduce the administrative workload faced by educators, and give teachers more time to focus on their learners.
            </p>
          </div>

          <div className="glass-obsidian rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-sky-300" />
              <h2 className="text-lg font-bold text-white">My mission for education</h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Through AMA_G AI, {bio.founderName} hopes to demonstrate how young innovators can use technology to make a meaningful difference in education and empower teachers everywhere.
            </p>
          </div>

          <div className="glass-obsidian rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Rocket className="w-5 h-5 text-sky-300" />
              <h2 className="text-lg font-bold text-white">Future ambitions</h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Continue improving AMA_G AI and make intelligent, dependable educational technology more accessible to teachers across devices.
            </p>
          </div>
        </div>

        {/* Editable Personal Details Form */}
        {editing && (
          <form
            onSubmit={handleSaveBio}
            className="rounded-2xl border border-zinc-700 bg-black/60 p-6 space-y-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className="w-4 h-4 text-sky-300" />
                <span>Update Creator Details</span>
              </div>
              <p className="text-xs text-zinc-400">
                Keep your accurate personal details up to date. Optional fields stay blank unless you choose to enter them.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Creator Name</label>
                <input
                  type="text"
                  value={bio.founderName}
                  onChange={(e) => setBio({...bio, founderName: e.target.value})}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">School</label>
                <input
                  type="text"
                  value={bio.school}
                  onChange={(e) => setBio({...bio, school: e.target.value})}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Education &amp; Focus (Optional)</label>
                <input
                  type="text"
                  value={bio.qualifications}
                  onChange={(e) => setBio({...bio, qualifications: e.target.value})}
                  placeholder="Optional"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Milestones (Optional)</label>
                <input
                  type="text"
                  value={bio.achievements}
                  onChange={(e) => setBio({...bio, achievements: e.target.value})}
                  placeholder="Optional"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Personal Note (Optional)</label>
                <textarea
                  rows={3}
                  value={bio.personalNote}
                  onChange={(e) => setBio({...bio, personalNote: e.target.value})}
                  placeholder="Optional: Add a message to educators..."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="submit"
                className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold min-h-[42px] cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Save Creator Profile
              </button>
            </div>
          </form>
        )}

        {savedMsg && <p className="text-xs text-emerald-300">{savedMsg}</p>}
      </section>
    </div>
  );
};
