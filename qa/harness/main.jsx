import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChatAuthContext } from '@qa-auth';
import MediaPosts from '@qa-component';
function Harness() {
  const [user,setUser] = useState(null);
  return <ChatAuthContext.Provider value={{ user, configured:true, loading:false, busy:false, error:'',
    login: async () => setUser({ displayName:'QA test account',getIdToken:async () => 'qa-test-alice' }), logout:async () => setUser(null) }}>
    <main><h1>Guildspace · QA isolated test</h1><p role="note">TEST ONLY: Firebase và S3 mô phỏng; MongoDB tạm. Không dùng tài khoản/dữ liệu thật.</p><MediaPosts/></main>
  </ChatAuthContext.Provider>;
}
createRoot(document.getElementById('root')).render(<Harness/>);
