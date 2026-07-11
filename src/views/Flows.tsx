import { WorkspaceProvider } from '../lib/workspace'
import FlowBuilder from './flows/FlowBuilder'

export default function Flows() {
  return (
    <WorkspaceProvider>
      <FlowBuilder />
    </WorkspaceProvider>
  )
}
