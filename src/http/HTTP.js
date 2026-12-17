const httpObj ={
    local :'http://127.0.0.1:8000/api/'
}



export const getActiveEnv = (env)=>{
    return httpObj['env']
}