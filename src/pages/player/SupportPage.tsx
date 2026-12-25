import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, Send } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { SUPPORT_FAQS } from '../../lib/constants';
import type { SupportTicket } from '../../types';

export function SupportPage() {
  const { supportTickets, submitSupportTicket } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('gameplay');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await submitSupportTicket(subject, category, message);
    if (ok) {
      setSubject('');
      setMessage('');
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-400 mb-1">FAQs, Ticket Submission & Live Admin Replies</p>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight">
          Help & Support
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Submit Ticket */}
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-amber-400" />
            Contact Support
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Topic</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                className="w-full bg-slate-950/60 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
              >
                <option value="gameplay">Gameplay & Modes</option>
                <option value="wallet">Wallet & Deposit Verification</option>
                <option value="referral">Referrals & Rewards</option>
                <option value="account">Account & Profile</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={120}
                placeholder="Brief summary of your question"
                className="w-full bg-slate-950/60 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Message</label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
                placeholder="Describe the issue or request clearly..."
                className="w-full bg-slate-950/60 border border-white/15 focus:border-amber-400 rounded-xl px-4 py-2.5 text-sm text-white outline-none resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || subject.trim().length < 3 || message.trim().length < 5}
              className="btn-3d-gold w-full py-3 rounded-xl text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Sending...' : 'Submit Ticket'}
            </button>
          </form>
        </div>

        {/* FAQs */}
        <div className="glass-panel rounded-3xl p-6 space-y-3">
          <h2 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-2">
            <HelpCircle className="w-4 h-4 text-amber-300" />
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-white/10">
            {SUPPORT_FAQS.map((faq, idx) => (
              <div key={idx} className="py-3">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-white cursor-pointer"
                >
                  <span>{faq.q}</span>
                  {openFaq === idx ? <ChevronUp className="w-4 h-4 shrink-0 text-amber-300" /> : <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />}
                </button>
                {openFaq === idx && <p className="text-xs text-slate-300 mt-2 leading-relaxed">{faq.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User's Tickets */}
      <div className="glass-panel rounded-3xl p-6">
        <h2 className="font-display font-bold text-base text-white mb-4">Your Support Tickets</h2>
        {supportTickets.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">You have not submitted any tickets yet.</p>
        ) : (
          <div className="space-y-3">
            {supportTickets.map((t) => (
              <div key={t.id} className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{t.subject}</h3>
                    <p className="text-xs text-slate-400 capitalize">{t.category}</p>
                  </div>
                  <span
                    className={`text-xs font-semibold capitalize ${
                      t.status === 'resolved' ? 'text-emerald-300' : t.status === 'in_progress' ? 'text-amber-300' : 'text-blue-300'
                    }`}
                  >
                    {t.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{t.message}</p>
                {t.adminReply && (
                  <div className="mt-2 pt-2 border-t border-white/10">
                    <p className="text-[11px] font-semibold text-emerald-300 mb-0.5">Admin Reply</p>
                    <p className="text-xs text-slate-200">{t.adminReply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
