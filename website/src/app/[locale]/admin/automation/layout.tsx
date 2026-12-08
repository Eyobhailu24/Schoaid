import { OperationsLayout } from '@/features/operations/layout';
export default function Layout(props:{params:Promise<{locale:string}>;children:React.ReactNode}){return <OperationsLayout {...props} area='automation'/>;}
