import { OperationsPage } from '@/features/operations/page';
export default function Page(props:{params:Promise<{locale:string;id?:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){return <OperationsPage {...props} area='discovery' view='candidates' detail/>;}
