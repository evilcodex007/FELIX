import type { BooksSectionId } from "./BooksModule";

export interface BooksSectionProps {
  onOpenBook: (id: string) => void;
  onShowDetail: (id: string) => void;
  onNavigate: (section: BooksSectionId) => void;
}
