import { getActiveEnv } from "./HTTP";

const baseUrl  =getActiveEnv('local')

export const url ={
    save_coversation :baseUrl+'conversation',
    chat_send :baseUrl+'chat/send',
    send_to_agent:baseUrl+'agent/run/',
    user_approval:baseUrl+'/api/user/approval/',
    get_conversation_id :baseUrl+'conversation/get/'
}