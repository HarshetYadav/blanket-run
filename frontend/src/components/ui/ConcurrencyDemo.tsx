/**
 * ConcurrencyDemo — interactive visual showing two volunteers
 * racing to claim the same delivery task simultaneously.
 *
 * Uses the real demoApi.claimDelivery under the hood so the
 * state mutation is genuine, not faked.
 */
import { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, Users, Zap } from 'lucide-react'
import * as api from '../../api/demoApi'
import { DEMO_USERS } from '../../data/demoData'
import { Button } from './Button'

type VolunteerState = 'idle' | 'racing' | 'won' | 'lost' | 'error'

interface VolunteerResult {
  state: VolunteerState
  message: string
  ms: number
}

const VOLUNTEER_A = DEMO_USERS.find(u => u.role === 'volunteer') ?? DEMO_USERS[0]
const VOLUNTEER_B = { ...VOLUNTEER_A, userId: 'user-vol-002', name: 'Priya Sharma' }

export function ConcurrencyDemo({ availableDeliveryId, onRaceComplete }: { availableDeliveryId: string | null; onRaceComplete?: () => void }) {
  const [volA, setVolA] = useState<VolunteerResult>({ state: 'idle', message: 'Waiting to race...', ms: 0 })
  const [volB, setVolB] = useState<VolunteerResult>({ state: 'idle', message: 'Waiting to race...', ms: 0 })
  const [raceLog, setRaceLog] = useState<string[]>([])
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)

  function reset() {
    setVolA({ state: 'idle', message: 'Waiting to race...', ms: 0 })
    setVolB({ state: 'idle', message: 'Waiting to race...', ms: 0 })
    setRaceLog([])
    setDone(false)
  }

  async function runRace() {
    if (!availableDeliveryId) return
    setRunning(true)
    setDone(false)
    setRaceLog([])
    setVolA({ state: 'racing', message: 'Sending claim request...', ms: 0 })
    setVolB({ state: 'racing', message: 'Sending claim request...', ms: 0 })

    const log: string[] = []
    log.push(`⚡ Both volunteers attempt to claim task #${availableDeliveryId.slice(-6).toUpperCase()} simultaneously`)
    setRaceLog([...log])

    // Fire both claims at exactly the same time — no await between them
    const startA = performance.now()
    const startB = performance.now()

    const [resultA, resultB] = await Promise.allSettled([
      api.claimDelivery(availableDeliveryId, VOLUNTEER_A.userId, VOLUNTEER_A.name),
      api.claimDelivery(availableDeliveryId, VOLUNTEER_B.userId, VOLUNTEER_B.name),
    ])

    const msA = Math.round(performance.now() - startA)
    const msB = Math.round(performance.now() - startB)

    // Exactly one should succeed (the demo API has the conditional check)
    const aWon = resultA.status === 'fulfilled'
    const bWon = resultB.status === 'fulfilled'

    setVolA({
      state: aWon ? 'won' : 'lost',
      message: aWon
        ? `✓ Claimed successfully in ${msA}ms`
        : `✗ Already claimed — conditional check failed (${msA}ms)`,
      ms: msA,
    })

    setVolB({
      state: bWon ? 'won' : 'lost',
      message: bWon
        ? `✓ Claimed successfully in ${msB}ms`
        : `✗ Already claimed — conditional check failed (${msB}ms)`,
      ms: msB,
    })

    if (aWon && !bWon) {
      log.push(`🏆 ${VOLUNTEER_A.name} won the race`)
      log.push(`🔒 Conditional write rejected ${VOLUNTEER_B.name}'s claim — task already has status = 'ASSIGNED'`)
      log.push(`ℹ️  In production: DynamoDB ConditionExpression: status = 'AVAILABLE' AND version = :expected`)
    } else if (bWon && !aWon) {
      log.push(`🏆 ${VOLUNTEER_B.name} won the race`)
      log.push(`🔒 Conditional write rejected ${VOLUNTEER_A.name}'s claim — task already has status = 'ASSIGNED'`)
      log.push(`ℹ️  In production: DynamoDB ConditionExpression: status = 'AVAILABLE' AND version = :expected`)
    } else if (aWon && bWon) {
      log.push(`⚠️  Both succeeded — this only happens in demo mode (in-memory store, no true atomic write)`)
      log.push(`ℹ️  In production DynamoDB, the transaction guarantees only one succeeds`)
    } else {
      log.push(`⚠️  Both failed — task may already have been claimed. Try resetting demo data.`)
    }

    setRaceLog([...log])
    setRunning(false)
    setDone(true)
    onRaceComplete?.()
  }

  const noTask = !availableDeliveryId

  return (
    <div className="rounded-2xl border-2 border-dashed border-[#F59E42]/50 bg-amber-50/40 p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#F59E42] flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <div>
            <div className="font-semibold text-[#172B4D] text-sm">Concurrency Race Demo</div>
            <div className="text-xs text-[#64748B]">Two volunteers, one task — only one can win</div>
          </div>
        </div>
        <div className="flex gap-2">
          {done && (
            <Button variant="outline" size="sm" onClick={reset}>Reset</Button>
          )}
          <Button
            size="sm"
            onClick={runRace}
            disabled={running || noTask}
            loading={running}
          >
            {noTask ? 'No available tasks' : running ? 'Racing...' : '⚡ Start Race'}
          </Button>
        </div>
      </div>

      {noTask && (
        <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-100 border border-amber-200 rounded-lg px-3 py-2">
          <AlertCircle size={13} />
          No AVAILABLE delivery tasks right now. Have an admin approve an allocation first to create one.
        </div>
      )}

      {/* Two volunteer cards */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { name: VOLUNTEER_A.name, label: 'Volunteer A', result: volA },
          { name: VOLUNTEER_B.name, label: 'Volunteer B', result: volB },
        ].map(({ name, label, result }) => (
          <div
            key={label}
            className={`rounded-xl border p-4 transition-all duration-300 ${
              result.state === 'won'
                ? 'bg-green-50 border-green-300'
                : result.state === 'lost'
                ? 'bg-red-50 border-red-200'
                : result.state === 'racing'
                ? 'bg-blue-50 border-blue-200 animate-pulse'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-full bg-[#142B45] flex items-center justify-center">
                <Users size={13} className="text-white" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#172B4D]">{name}</div>
                <div className="text-[10px] text-[#64748B]">{label}</div>
              </div>
              <div className="ml-auto">
                {result.state === 'racing' && <Loader2 size={14} className="text-blue-500 animate-spin" />}
                {result.state === 'won' && <CheckCircle2 size={14} className="text-green-600" />}
                {result.state === 'lost' && <AlertCircle size={14} className="text-red-500" />}
              </div>
            </div>
            <p className={`text-xs leading-relaxed ${
              result.state === 'won' ? 'text-green-700 font-medium' :
              result.state === 'lost' ? 'text-red-600' :
              'text-[#64748B]'
            }`}>
              {result.message}
            </p>
          </div>
        ))}
      </div>

      {/* Race log */}
      {raceLog.length > 0 && (
        <div className="bg-[#0d1f33] rounded-xl p-4 space-y-1.5">
          <div className="text-[10px] font-semibold text-white/40 uppercase tracking-widest mb-2">Race Log</div>
          {raceLog.map((line, i) => (
            <div key={i} className="text-xs font-mono text-green-400 leading-relaxed">{line}</div>
          ))}
        </div>
      )}

      {/* Explanation */}
      <div className="text-xs text-[#64748B] leading-relaxed border-t border-amber-200/60 pt-3">
        <strong className="text-[#172B4D]">How it works in production:</strong> Each claim issues a DynamoDB
        {' '}<code className="bg-slate-100 px-1 rounded">ConditionExpression: status = 'AVAILABLE' AND version = :v</code>.
        The first write atomically flips status to <code className="bg-slate-100 px-1 rounded">ASSIGNED</code> and
        increments the version. The second write's condition fails instantly — no locks, no polling.
      </div>
    </div>
  )
}
