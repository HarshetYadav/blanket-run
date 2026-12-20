import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowRight, CheckCircle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import * as api from '../api/demoApi'
import { urgencyBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../context/AuthContext'
import type { Match } from '../types'

function ScoreBar({ score }: { score: number }) {
  const color = score >= 80 ? 'bg-green-500' : score >= 60 ? 'bg-amber-500' : 'bg-red-400'
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className={`text-sm font-bold ${score >= 80 ? 'text-green-600' : score >= 60 ? 'text-amber-600' : 'text-red-500'}`}>{score}</span>
    </div>
  )
}

export function MatchesPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [confirmMatch, setConfirmMatch] = useState<Match | null>(null)
  const [successMsg, setSuccessMsg] = useState('')
  const [conflictMsg, setConflictMsg] = useState('')

  const { data: matches, isLoading, error, refetch } = useQuery({
    queryKey: ['matches'],
    queryFn: api.getMatches,
  })

  const { mutate: approve, isPending } = useMutation({
    mutationFn: (match: Match) =>
      api.approveAllocation(match.matchId, match.suggestedQuantity, user?.userId ?? 'user-admin-001'),
    onSuccess: (_, match) => {
      qc.invalidateQueries({ queryKey: ['donations'] })
      qc.invalidateQueries({ queryKey: ['requests'] })
      qc.invalidateQueries({ queryKey: ['deliveries'] })
      qc.invalidateQueries({ queryKey: ['dashboard-kpis'] })
      qc.invalidateQueries({ queryKey: ['activity'] })
      setConfirmMatch(null)
      setSuccessMsg(`Allocated ${match.suggestedQuantity} ${match.donation.category} from ${match.donation.organizationName} to ${match.request.shelterName}`)
      setTimeout(() => setSuccessMsg(''), 5000)
    },
    onError: (err: Error & { code?: string }) => {
      setConfirmMatch(null)
      if (err.code === 'INSUFFICIENT_INVENTORY' || err.message.includes('Insufficient')) {
        setConflictMsg('⚡ Transaction conflict: inventory changed between your read and write. Another admin approved this allocation first. This is exactly what DynamoDB TransactWriteItems prevents — your write was rejected with a ConditionalCheckFailed. Refresh to see current state.')
      } else {
        setConflictMsg(`Allocation failed: ${err.message}`)
      }
    },
  })

  if (isLoading) return <LoadingState rows={4} />
  if (error) return <ErrorState onRetry={refetch} />

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D]">Smart Matching</h2>
        <p className="text-sm text-[#64748B] mt-0.5">
          Algorithmically matched donations to shelter requests. Scored on urgency, category, location, and quantity.
        </p>
      </div>

      {/* Scoring legend */}
      <Card>
        <CardContent className="py-3">
          <div className="flex flex-wrap gap-6 text-xs text-[#64748B]">
            <div><span className="font-semibold text-[#172B4D]">Scoring formula:</span> (Urgency × 40) + (Category × 30) + (Location × 20) + (Quantity × 10)</div>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> ≥80 Strong match</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-amber-500 inline-block" /> 60–79 Good match</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-red-400 inline-block" /> &lt;60 Weak match</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {successMsg && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-200 text-green-700">
          <CheckCircle size={18} className="flex-shrink-0" />
          <span className="text-sm font-medium">{successMsg}. Delivery task created.</span>
        </div>
      )}

      {conflictMsg && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold mb-1">DynamoDB Transaction Rejected</p>
            <p className="text-sm">{conflictMsg}</p>
          </div>
          <button onClick={() => setConflictMsg('')} className="text-red-400 hover:text-red-600 text-xs underline flex-shrink-0">Dismiss</button>
        </div>
      )}

      {(!matches || matches.length === 0) ? (
        <Card>
          <EmptyState icon={Sparkles} title="No matches available" description="All open requests have been fully matched or there are no active donations." />
        </Card>
      ) : (
        <div className="space-y-4">
          {matches.map(match => (
            <Card key={match.matchId}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3 flex-wrap">
                    <CardTitle>Match #{match.matchId.slice(-4).toUpperCase()}</CardTitle>
                    {urgencyBadge(match.request.urgency)}
                    <span className="text-sm text-[#64748B]">{match.donation.category}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-32"><ScoreBar score={match.score} /></div>
                    {user?.role === 'admin' && (
                      <Button size="sm" onClick={() => setConfirmMatch(match)}>Approve Allocation</Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-6">
                  {/* Donation */}
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-2">Donation Source</div>
                    <div className="font-semibold text-[#172B4D]">{match.donation.organizationName}</div>
                    <div className="text-sm text-[#64748B] mt-1">{match.donation.itemName}</div>
                    <div className="text-sm text-[#64748B]">{match.donation.city}</div>
                    <div className="mt-2 text-sm"><span className="font-semibold text-green-600">{match.donation.availableQuantity}</span> available</div>
                  </div>

                  {/* Arrow */}
                  <div className="flex items-center justify-center">
                    <div className="text-center">
                      <ArrowRight size={28} className="text-[#F59E42] mx-auto" />
                      <div className="mt-1 text-sm font-semibold text-[#172B4D]">{match.suggestedQuantity} items</div>
                      <div className="text-xs text-[#64748B]">suggested</div>
                    </div>
                  </div>

                  {/* Request */}
                  <div className="bg-orange-50 rounded-lg p-4">
                    <div className="text-xs font-semibold text-orange-600 uppercase tracking-wide mb-2">Shelter Request</div>
                    <div className="font-semibold text-[#172B4D]">{match.request.shelterName}</div>
                    <div className="text-sm text-[#64748B] mt-1">{match.request.category}</div>
                    <div className="text-sm text-[#64748B]">{match.request.city}</div>
                    <div className="mt-2 text-sm"><span className="font-semibold text-orange-600">{match.request.requestedQuantity - match.request.allocatedQuantity}</span> still needed</div>
                  </div>
                </div>

                {/* Reasons */}
                <div className="mt-4 p-3 bg-slate-50 rounded-lg">
                  <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wide mb-2">Why this match?</div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {match.reasons.map(r => (
                      <div key={r.factor} className="flex items-start gap-2 text-sm">
                        <CheckCircle size={14} className="text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <span className="font-medium text-[#172B4D]">{r.factor}:</span>{' '}
                          <span className="text-[#64748B]">{r.description}</span>
                          <span className="text-xs text-[#64748B] ml-1">(+{r.score} pts)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Confirmation modal */}
      <Modal open={!!confirmMatch} onClose={() => setConfirmMatch(null)} title="Confirm Allocation" size="sm">
        {confirmMatch && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm">
              <AlertCircle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800">This action will:</p>
                <ul className="mt-1 space-y-1 text-amber-700">
                  <li>• Reserve {confirmMatch.suggestedQuantity} {confirmMatch.donation.category} from {confirmMatch.donation.organizationName}</li>
                  <li>• Allocate to {confirmMatch.request.shelterName}</li>
                  <li>• Create a new delivery task for volunteers</li>
                </ul>
              </div>
            </div>
            <p className="text-sm text-[#64748B]">This operation uses a DynamoDB transaction to prevent race conditions. If inventory has changed, you'll see a conflict error.</p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setConfirmMatch(null)}>Cancel</Button>
              <Button loading={isPending} onClick={() => approve(confirmMatch)}>Confirm Allocation</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
