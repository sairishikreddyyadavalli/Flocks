import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { Layout } from '@/components/Layout';
import { FlocksHubPage } from '@/pages/FlocksHubPage';
import { DiscoverFlocksPage } from '@/pages/DiscoverFlocksPage';
import { CreateFlockPage } from '@/pages/CreateFlockPage';
import { FlockDetailPage } from '@/pages/FlockDetailPage';
import { FlockCommunityPage } from '@/pages/FlockCommunityPage';
import { FlockChatPage } from '@/pages/FlockChatPage';
import { FlockMembersPage } from '@/pages/FlockMembersPage';
import { FlockEventsPage } from '@/pages/FlockEventsPage';
import { FlockExpensesPage } from '@/pages/FlockExpensesPage';
import { MyFlocksPage } from '@/pages/MyFlocksPage';
import { InvitationsPage } from '@/pages/InvitationsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { AuthPage } from '@/pages/AuthPage';
import { MemberProfilePage } from '@/pages/MemberProfilePage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Navigate to="/flocks" replace />} />
            <Route path="/flocks" element={<FlocksHubPage />} />
            <Route path="/flocks/discover" element={<DiscoverFlocksPage />} />
            <Route path="/flocks/create" element={<CreateFlockPage />} />
            <Route path="/flocks/:flockId" element={<FlockDetailPage />} />
            <Route path="/flocks/:flockId/community" element={<FlockCommunityPage />} />
            <Route path="/flocks/:flockId/chat" element={<FlockChatPage />} />
            <Route path="/flocks/:flockId/members" element={<FlockMembersPage />} />
            <Route path="/flocks/:flockId/events" element={<FlockEventsPage />} />
            <Route path="/flocks/:flockId/expenses" element={<FlockExpensesPage />} />
            <Route path="/my-flocks" element={<MyFlocksPage />} />
            <Route path="/flock-invitations" element={<InvitationsPage />} />
            <Route path="/flock-notifications" element={<NotificationsPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/profile/:userId" element={<MemberProfilePage />} />
            <Route path="*" element={<Navigate to="/flocks" replace />} />
          </Routes>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
