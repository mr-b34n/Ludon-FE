import { createRouter, RouterProvider } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { IconContext } from '@phosphor-icons/react'
import { queryClient } from './shared/lib/queryClient'
import { syncSentryUser } from './shared/lib/sentry'
import { routeTree } from './routeTree.gen'
import './App.css'
import { useEffect } from 'react';
import { useAuthStore } from './features/auth';
import {
    GlobalErrorBoundary,
    NotFoundFallback,
    RouteErrorFallback,
} from './shared/components/ui/GlobalErrorBoundary';

const router = createRouter({
    routeTree,
    defaultErrorComponent: RouteErrorFallback,
    defaultNotFoundComponent: NotFoundFallback,
});
const ICON_CONTEXT_VALUE = { weight: 'fill' as const };

declare module '@tanstack/react-router' {
    interface Register {
        router: typeof router
    }
}

const App = () => {
    const initializeAuth = useAuthStore((state) => state.initializeAuth);
    const user = useAuthStore((state) => state.user);

    useEffect(() => {
        initializeAuth();
    }, [initializeAuth]);

    useEffect(() => {
        syncSentryUser(user ? { id: user.id, username: user.username } : null);
    }, [user]);

    return (
        <GlobalErrorBoundary>
            <IconContext.Provider value={ICON_CONTEXT_VALUE}>
                <QueryClientProvider client={queryClient}>
                    <RouterProvider router={router} />
                </QueryClientProvider>
            </IconContext.Provider>
        </GlobalErrorBoundary>
    )
}

export default App
