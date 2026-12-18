import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
const root=fileURLToPath(new URL('../',import.meta.url));
const child=fork(path.join(root,'qa/harness/server.mjs'),[],{cwd:root,windowsHide:true,
 stdio:['ignore','inherit','inherit','ipc'],env:{...getDefaultEnvironment(),
 QA_UI_PORT:'4177',QA_API_PORT:'4178',QA_OUTPUT_DIR:path.join(root,'e2e/artifacts'),
 ...(process.env.MONGOMS_VERSION?{MONGOMS_VERSION:process.env.MONGOMS_VERSION}:{}),
 ...(process.env.MONGOMS_DISTRO?{MONGOMS_DISTRO:process.env.MONGOMS_DISTRO}:{}),
}});
child.on('exit',code=>{process.exitCode=code||0;});
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{if(child.connected)child.send('shutdown');});
