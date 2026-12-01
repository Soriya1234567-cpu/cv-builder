'use client';

import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cv-builder/ui';

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

/** Shared centered container for authentication and onboarding forms. */
export function AuthCard({ title, subtitle, children }: AuthCardProps): React.JSX.Element {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  );
}
