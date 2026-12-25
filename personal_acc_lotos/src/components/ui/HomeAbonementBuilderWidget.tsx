import { ABONEMENT_BUILDER_APP_ID, openVkMiniApp, tapSelection } from '../../vkBridge'
import { Chevron } from './Chevron'
import './HomeAbonementBuilderWidget.css'

export function HomeAbonementBuilderWidget() {
  return (
    <button
      type="button"
      className="home-abonement-builder lotos-card"
      onClick={() => {
        tapSelection()
        void openVkMiniApp(ABONEMENT_BUILDER_APP_ID)
      }}
    >
      <div className="home-abonement-builder__copy">
        <p className="home-abonement-builder__eyebrow">Конструктор</p>
        <h3 className="home-abonement-builder__title">Собери свой абонемент</h3>
        <p className="home-abonement-builder__text">
          Гибкая настройка занятий под любой вкус
        </p>
      </div>
      <span className="home-abonement-builder__chevron" aria-hidden="true">
        <Chevron />
      </span>
    </button>
  )
}
