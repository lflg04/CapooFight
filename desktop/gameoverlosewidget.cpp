#include "gameoverlosewidget.h"
#include "ui_gameoverlosewidget.h"
#include "initialmenu.h"
#include "configuresmanage.h"
GameOverLoseWidget::GameOverLoseWidget(QWidget *parent) :
    QWidget(parent),
    ui(new Ui::gameoverlosewidget)
{
    ui->setupUi(this);

    this->setObjectName("gameoverlosewidget");
    this->setFixedSize(408, 623);
    this->setAttribute(Qt::WA_StyledBackground);
    this->setAttribute(Qt::WA_DeleteOnClose);

    this->setStyleSheet(
        "#gameoverlosewidget {"
        "border-image: url(:/img/ImagesForCapoo/LoseWidgetBackground.png) 0 0 0 0 stretch stretch;"
        "}"
    );

    connect(ui->Exit,&QPushButton::clicked,this,&GameOverLoseWidget::close);
    connect(ui->BackToInitialMenu,&QPushButton::clicked,this,&GameOverLoseWidget::BackToInitialMenu);
}

GameOverLoseWidget::~GameOverLoseWidget()
{
    delete ui;
}

void GameOverLoseWidget::BackToInitialMenu()
{
    this->close();
    InitialMenu* newgamewidget = new InitialMenu();
    newgamewidget->show();
}
