import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center px-4">
      <div className="text-center">
        <div className="text-8xl font-bold text-[#142B45] mb-4">404</div>
        <h1 className="text-2xl font-bold text-[#172B4D] mb-2">Page not found</h1>
        <p className="text-[#64748B] mb-8">The page you're looking for doesn't exist or has been moved.</p>
        <Link to="/"><Button variant="primary">Back to Home</Button></Link>
      </div>
    </div>
  )
}
