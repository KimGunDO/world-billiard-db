import {requireChatGPTUser} from '../chatgpt-auth';
import Tablet from './tablet';
export const dynamic='force-dynamic';
export default async function Page(){await requireChatGPTUser('/tablet');return <Tablet/>;}
