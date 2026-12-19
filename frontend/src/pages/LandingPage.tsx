import {
  ArrowRight,
  BarChart3,
  CheckCircle,
  Heart,
  Package,
  Shield,
  Sparkles,
  Truck,
  Users,
  Zap,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import * as api from '../api/demoApi'

const STEPS = [
  { icon: Package, title: 'Donate Supplies', desc: 'Donation centers register available winter essentials with quantities and pickup details.' },
  { icon: Heart, title: 'Request Essentials', desc: 'Shelters submit requests specifying category, urgency, and delivery requirements.' },
  { icon: Sparkles, title: 'Match and Assign', desc: 'Our algorithm finds the best donation for each request, scored on urgency, proximity, and availability.' },
  { icon: Truck, title: 'Deliver Warmth', desc: 'Volunteers claim delivery tasks and complete the journey from donation center to shelter.' },
]

const FEATURES = [
  { icon: Sparkles, title: 'Smart Donation Matching', desc: 'Deterministic scoring algorithm matches donations to requests by urgency, category, location, and quantity.' },
  { icon: Package, title: 'Real-Time Inventory Tracking', desc: 'Available, reserved, and delivered quantities update atomically with every operation.' },
  { icon: Users, title: 'Volunteer Coordination', desc: 'Volunteers browse tasks, claim deliveries, and update status at each step.' },
  { icon: Zap, title: 'Urgent Request Prioritization', desc: 'Critical and high-urgency requests surface at the top of every dashboard and matching view.' },
  { icon: BarChart3, title: 'Impact Analytics', desc: 'Live metrics on items delivered, shelters supported, and fulfillment rates.' },
  { icon: Shield, title: 'Concurrency-Safe Operations', desc: 'DynamoDB transactions prevent double-allocation or duplicate volunteer claims under any load.' },
]

const AWS_SERVICES = [
  { name: 'AWS Lambda', purpose: 'Serverless compute — scales to zero, no idle cost' },
  { name: 'Amazon API Gateway', purpose: 'REST API with built-in throttling and auth' },
  { name: 'Amazon DynamoDB', purpose: 'Transactional writes for race-condition-free inventory' },
  { name: 'Amazon Cognito', purpose: 'Role-based JWT authentication' },
  { name: 'AWS Amplify Hosting', purpose: 'Frontend deployment with CI/CD' },
  { name: 'Amazon CloudWatch', purpose: 'Structured logs and operational metrics' },
]

export function LandingPage() {
  const { data: impact } = useQuery({
    queryKey: ['impact-metrics'],
    queryFn: api.getImpactMetrics,
  })

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#F59E42] rounded-lg flex items-center justify-center">
              <Heart size={16} className="text-white" />
            </div>
            <span className="font-bold text-[#142B45] text-lg">Blanket Run</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="#how-it-works" className="hidden md:block text-sm text-[#64748B] hover:text-[#172B4D] transition-colors">How It Works</a>
            <a href="#technology" className="hidden md:block text-sm text-[#64748B] hover:text-[#172B4D] transition-colors">Technology</a>
            <Link to="/login" className="px-4 py-2 rounded-lg bg-[#142B45] text-white text-sm font-medium hover:bg-[#1e3d5e] transition-colors">
              Explore Demo
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#142B45] via-[#1e3d5e] to-[#426585] text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-20 w-96 h-96 rounded-full bg-[#F59E42] blur-3xl" />
          <div className="absolute bottom-10 right-20 w-64 h-64 rounded-full bg-blue-400 blur-3xl" />
        </div>
        <div className="relative max-w-6xl mx-auto px-6 py-24 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-sm text-white/80 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#F59E42] animate-pulse" />
            AWS × WeMakeDevs Winter Hacks 2026
          </div>
          <h1 className="text-5xl md:text-6xl font-bold leading-tight mb-6 max-w-4xl mx-auto">
            Deliver warmth<br />
            <span className="text-[#F59E42]">where it's needed most.</span>
          </h1>
          <p className="text-lg md:text-xl text-white/70 max-w-2xl mx-auto mb-10">
            An intelligent winter relief network connecting donation centers, shelters, and volunteers
            through a reliable serverless platform.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/login" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#F59E42] text-white font-semibold hover:bg-[#e08c35] transition-colors shadow-lg">
              Explore Demo <ArrowRight size={18} />
            </Link>
            <a href="#how-it-works" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors border border-white/20">
              View How It Works
            </a>
          </div>

          {/* Flow diagram */}
          <div className="mt-16 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-0">
            {['Donation Center', 'Blanket Run', 'Volunteer', 'Shelter'].map((label, i) => (
              <div key={label} className="flex items-center gap-2">
                <div className={`px-4 py-2 rounded-xl text-sm font-semibold border ${i === 1 ? 'bg-[#F59E42] border-[#F59E42] text-white shadow-lg' : 'bg-white/10 border-white/20 text-white'}`}>
                  {label}
                </div>
                {i < 3 && <ArrowRight size={16} className="text-white/40 hidden sm:block" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Impact Numbers */}
      <section className="bg-[#F5F7FA] py-16">
        <div className="max-w-6xl mx-auto px-6 text-center">
          <p className="text-sm text-[#64748B] mb-2">Demo platform statistics — updates as you interact with the demo</p>
          <h2 className="text-3xl font-bold text-[#172B4D] mb-10">Community Impact</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { value: (impact?.totalItemsDelivered ?? 0).toLocaleString(), label: 'Items Delivered' },
              { value: impact?.sheltersSupported ?? 0, label: 'Shelters Supported' },
              { value: impact?.completedDeliveries ?? 0, label: 'Deliveries Completed' },
              { value: impact?.activeVolunteers ?? 0, label: 'Active Volunteers' },
            ].map(item => (
              <div key={item.label} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="text-3xl font-bold text-[#142B45]">{item.value}</div>
                <div className="text-sm text-[#64748B] mt-1">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 max-w-6xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-[#172B4D]">How It Works</h2>
          <p className="mt-3 text-[#64748B] max-w-xl mx-auto">From surplus warmth to the people who need it — four clear steps.</p>
        </div>
        <div className="grid md:grid-cols-4 gap-6">
          {STEPS.map((step, i) => {
            const Icon = step.icon
            return (
              <div key={step.title} className="relative text-center">
                <div className="w-12 h-12 rounded-xl bg-[#142B45] text-white flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <Icon size={22} />
                </div>
                <div className="absolute top-6 left-[calc(50%+24px)] w-[calc(100%-48px)] h-px bg-slate-200 hidden md:block" style={{ display: i === 3 ? 'none' : '' }} />
                <div className="text-xs font-bold text-[#F59E42] uppercase tracking-widest mb-1">Step {i + 1}</div>
                <h3 className="font-semibold text-[#172B4D] mb-2">{step.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{step.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Features */}
      <section className="bg-[#F5F7FA] py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#172B4D]">Platform Features</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {FEATURES.map(f => {
              const Icon = f.icon
              return (
                <div key={f.title} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                  <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center mb-4">
                    <Icon size={20} className="text-[#F59E42]" />
                  </div>
                  <h3 className="font-semibold text-[#172B4D] mb-2">{f.title}</h3>
                  <p className="text-sm text-[#64748B] leading-relaxed">{f.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Technology */}
      <section id="technology" className="py-20 max-w-6xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-[#172B4D]">Built on AWS</h2>
          <p className="mt-3 text-[#64748B] max-w-xl mx-auto">
            AWS services aren't decorative here — each one solves a specific problem in the relief logistics workflow.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {AWS_SERVICES.map(s => (
            <div key={s.name} className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 bg-white shadow-sm">
              <CheckCircle size={18} className="text-[#F59E42] mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-semibold text-sm text-[#172B4D]">{s.name}</div>
                <div className="text-xs text-[#64748B] mt-0.5">{s.purpose}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#142B45] text-white py-20">
        <div className="max-w-2xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to explore?</h2>
          <p className="text-white/70 mb-8">Try any role — Administrator, Donation Center, Shelter, or Volunteer — with pre-loaded demo data. No sign-up required.</p>
          <Link to="/login" className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-[#F59E42] text-white font-semibold hover:bg-[#e08c35] transition-colors shadow-lg text-lg">
            Launch Demo <ArrowRight size={20} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0d1f33] text-white/50 py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-[#F59E42] rounded flex items-center justify-center">
              <Heart size={12} className="text-white" />
            </div>
            <span className="font-semibold text-white">Blanket Run</span>
            <span className="text-white/30">—</span>
            <span>Winter Relief Logistics Platform</span>
          </div>
          <div className="flex items-center gap-4">
            <span>Built with React, Python, AWS Lambda, DynamoDB</span>
            <span className="text-white/30">|</span>
            <span>AWS × WeMakeDevs Winter Hacks 2026</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
