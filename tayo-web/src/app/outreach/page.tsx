"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/button";
import { useResearchSession } from "@/lib/use-research-session";
import {
  api,
  OutreachDraftItem,
} from "@/lib/api";
import {
  Mail,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Edit3,
  Save,
  Loader2,
  Quote,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

function OutreachContent() {
  const initialOppId = useSearchParams().get("opportunity_id");
  return <DraftList key={initialOppId} initialOppId={initialOppId} />;
}

function DraftList({ initialOppId }: { initialOppId: string | null }) {
  const signedIn = useResearchSession();

  const [drafts, setDrafts] = useState<OutreachDraftItem[]>([]);
  const [selectedDraft, setSelectedDraft] = useState<OutreachDraftItem | null>(null);
  const [subjectInput, setSubjectInput] = useState("");
  const [bodyInput, setBodyInput] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchDrafts = React.useCallback(() => {
    const oppId = initialOppId ? Number(initialOppId) : undefined;
    return api.listOutreachDrafts(undefined, oppId).then(list => {
      setDrafts(list);
      if (list.length > 0) {
        const active = list[0];
        setSelectedDraft(active);
        setSubjectInput(active.subject);
        setBodyInput(active.body);
      } else {
        setSelectedDraft(null);
      }
    }).catch((err: unknown) => {
      console.error("Failed to load drafts:", err);
    }).finally(() => setIsLoading(false));
  }, [initialOppId]);

  useEffect(() => {
    if (signedIn) void fetchDrafts();
  }, [signedIn, fetchDrafts]);

  const handleSelectDraft = (d: OutreachDraftItem) => {
    setSelectedDraft(d);
    setSubjectInput(d.subject);
    setBodyInput(d.body);
    setIsEditing(false);
    setMessage(null);
  };

  const handleSaveEdits = async () => {
    if (!selectedDraft) return;
    setIsSaving(true);
    setMessage(null);
    try {
      const updated = await api.editOutreachDraft(selectedDraft.id, subjectInput, bodyInput);
      setSelectedDraft(updated);
      setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setIsEditing(false);
      setMessage({ type: "success", text: "Draft changes saved successfully." });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error && err.message ? err.message : "Failed to save edits." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveDraft = async () => {
    if (!selectedDraft) return;
    setIsApproving(true);
    setMessage(null);
    try {
      const approval = await api.approveOutreachDraft(selectedDraft.id, "Approved via TAYO Web Interface");
      // Update local draft status
      const updatedDraft = { ...selectedDraft, status: "APPROVED" };
      setSelectedDraft(updatedDraft);
      setDrafts((prev) => prev.map((d) => (d.id === updatedDraft.id ? updatedDraft : d)));
      setShowApprovalModal(false);
      setMessage({
        type: "success",
        text: `Draft approved by ${approval.approved_by}. AUTO_SEND=false enforced: Draft remains ready for manual dispatch.`,
      });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error && err.message ? err.message : "Approval failed." });
    } finally {
      setIsApproving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                Human In The Loop
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              <span className="text-[11px] text-amber-700 font-medium">
                Mandatory Approval Gate
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
              Outreach Review Workspace
            </h1>
            <p className="text-xs text-[#666666] mt-0.5">
              Review, edit, and authorize grounded communications. AUTO_SEND is permanently disabled.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => { setIsLoading(true); void fetchDrafts(); }}
            className="text-xs border-[#E7E4DC] hover:bg-[#F8F7F3] gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Drafts
          </Button>
        </div>

        {/* Safety Warning Banner */}
        <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/90 text-xs text-amber-900 flex items-start gap-3 shadow-xs">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-amber-950">
              No Automated Cold Outreach Policy (V14.0 Strict Compliance)
            </h4>
            <p className="leading-relaxed">
              TAYO does not send cold outreach emails automatically. Every drafted message requires explicit operator approval and must be reviewed against verified candidate evidence. Resend is configured strictly for transactional system notifications.
            </p>
          </div>
        </div>

        {/* Message Banner */}
        {message && (
          <div
            className={`p-3.5 rounded-xl text-xs flex items-center gap-2 ${
              message.type === "success"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                : "bg-red-50 border border-red-200 text-red-800"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Two-Column Outreach Interface */}
        {isLoading ? (
          <div className="py-20 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#111111] mx-auto mb-2" />
            <p className="text-xs text-[#666666]">Loading outreach workspace...</p>
          </div>
        ) : drafts.length === 0 ? (
          <div className="bg-white border border-[#E7E4DC] rounded-2xl p-12 text-center">
            <Mail className="w-10 h-10 text-[#888888] mx-auto mb-3" />
            <h3 className="text-sm font-bold text-[#111111]">
              No Outreach Drafts Generated Yet
            </h3>
            <p className="text-xs text-[#666666] mt-1 mb-4">
              Select an opportunity in the radar and generate a tailored, evidence-backed draft.
            </p>
            <Button size="sm" asChild className="bg-[#111111] text-white text-xs">
              <Link href="/opportunities">Open Opportunity Radar</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Draft Queue */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#666666] px-1">
                Draft Queue ({drafts.length})
              </h3>
              <div className="space-y-2.5">
                {drafts.map((d) => {
                  const isSelected = selectedDraft?.id === d.id;
                  const isApproved = d.status === "APPROVED";
                  return (
                    <div
                      key={d.id}
                      onClick={() => handleSelectDraft(d)}
                      className={`p-4 rounded-xl border text-xs cursor-pointer transition-all space-y-1.5 ${
                        isSelected
                          ? "bg-white border-[#2563EB] shadow-xs"
                          : "bg-white border-[#E7E4DC] hover:border-[#D9D5CB]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#111111] truncate max-w-[180px]">
                          {d.subject}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                            isApproved
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {d.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#666666] line-clamp-2">
                        {d.body}
                      </p>
                      <div className="text-[10px] text-[#888888] pt-1">
                        Tone: {d.tone} • Opportunity #{d.opportunity_id}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Draft Editor & Approval Gate */}
            {selectedDraft && (
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white border border-[#E7E4DC] rounded-2xl p-6 shadow-xs space-y-5">
                  {/* Top Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F0EDE6]">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                          Status:
                        </span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded uppercase ${
                            selectedDraft.status === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {selectedDraft.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#888888] mt-0.5">
                        Draft ID: {selectedDraft.id}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isEditing ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSubjectInput(selectedDraft.subject);
                              setBodyInput(selectedDraft.body);
                              setIsEditing(false);
                            }}
                            className="text-xs border-[#E7E4DC] h-8"
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={handleSaveEdits}
                            disabled={isSaving}
                            className="text-xs bg-[#111111] text-white hover:bg-black h-8 gap-1.5"
                          >
                            {isSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            Save Changes
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setIsEditing(true)}
                          className="text-xs border-[#E7E4DC] hover:bg-[#F8F7F3] h-8 gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit Draft
                        </Button>
                      )}

                      {selectedDraft.status !== "APPROVED" && (
                        <Button
                          size="sm"
                          onClick={() => setShowApprovalModal(true)}
                          className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white h-8 gap-1.5 shadow-xs"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Authorize Draft
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Subject Field */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#444444]">
                      Subject Line:
                    </label>
                    {isEditing ? (
                      <input
                        type="text"
                        value={subjectInput}
                        onChange={(e) => setSubjectInput(e.target.value)}
                        className="w-full text-xs font-semibold p-2.5 bg-[#FCFBF8] border border-[#E7E4DC] rounded-xl focus:border-[#2563EB] focus:outline-none"
                      />
                    ) : (
                      <p className="text-xs font-bold text-[#111111] p-2.5 bg-[#FCFBF8] rounded-xl border border-[#E7E4DC]">
                        {selectedDraft.subject}
                      </p>
                    )}
                  </div>

                  {/* Body Field */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#444444]">
                      Email Body:
                    </label>
                    {isEditing ? (
                      <textarea
                        rows={12}
                        value={bodyInput}
                        onChange={(e) => setBodyInput(e.target.value)}
                        className="w-full text-xs p-3 font-mono bg-[#FCFBF8] border border-[#E7E4DC] rounded-xl focus:border-[#2563EB] focus:outline-none leading-relaxed"
                      />
                    ) : (
                      <div className="text-xs text-[#222222] p-4 bg-[#FCFBF8] rounded-xl border border-[#E7E4DC] whitespace-pre-wrap leading-relaxed font-sans">
                        {selectedDraft.body}
                      </div>
                    )}
                  </div>

                  {/* Embedded Evidence Citations Preview */}
                  {selectedDraft.evidence_used && selectedDraft.evidence_used.length > 0 && (
                    <div className="pt-4 border-t border-[#F0EDE6] space-y-2">
                      <div className="flex items-center gap-1.5">
                        <Quote className="w-3.5 h-3.5 text-[#2563EB]" />
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#666666]">
                          Evidence Anchors Embedded in Draft
                        </h4>
                      </div>
                      <div className="space-y-1.5">
                        {selectedDraft.evidence_used.map((ev, idx) => (
                          <div
                            key={idx}
                            className="p-2 rounded-lg bg-[#F8F7F3] border border-[#E7E4DC] text-[11px] text-[#444444] italic"
                          >
                            &ldquo;{ev}&rdquo;
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* HUMAN APPROVAL CONFIRMATION MODAL */}
        {showApprovalModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="bg-white border border-[#E7E4DC] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    Human Authorization Gate
                  </h3>
                  <p className="text-xs text-[#666666]">
                    Explicit confirmation required before approval.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FCFBF8] border border-[#E7E4DC] text-xs space-y-2">
                <p className="text-[#333333]">
                  <strong>You are approving this outreach draft:</strong>
                </p>
                <p className="text-[#666666] italic line-clamp-2">
                  &ldquo;{selectedDraft?.subject}&rdquo;
                </p>
                <div className="pt-1 text-[11px] text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                  ⚠️ <strong>AUTO_SEND remains FALSE:</strong> Approving unlocks this draft for external dispatch, but TAYO will never transmit without your physical send action.
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowApprovalModal(false)}
                  disabled={isApproving}
                  className="text-xs border-[#E7E4DC]"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleApproveDraft}
                  disabled={isApproving}
                  className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                >
                  {isApproving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Recording Approval...
                    </>
                  ) : (
                    <>
                      Confirm & Approve Draft
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="py-6 text-center text-xs text-[#888888]">
        TAYO V14.0 — Human Approval Gate Enforced • Zero Automated Cold Mail.
      </footer>
    </div>
  );
}

export default function OutreachPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center">
          <div className="flex items-center gap-3 text-xs text-[#666666]">
            <Loader2 className="w-4 h-4 animate-spin text-[#111111]" />
            Loading outreach workspace...
          </div>
        </div>
      }
    >
      <OutreachContent />
    </React.Suspense>
  );
}
