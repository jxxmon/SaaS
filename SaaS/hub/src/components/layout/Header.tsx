import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getToolById } from '@/data/tools';

interface HeaderProps {
  lang: 'ko' | 'ja';
  dictionary: any;
}

export default function Header({ lang, dictionary }: HeaderProps) {
  const router = useRouter();
  
  const handleLanguageChange = (newLang: 'ko' | 'ja') => {
    // Navigate to the matching localized path when the language changes
    const currentPath = window.location.pathname;
    const newPath = currentPath.replace(/^\/(ko|ja)/, );
    router.push(newPath);
  };

  return (
    <header className=sticky
