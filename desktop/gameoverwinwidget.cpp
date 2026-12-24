#include "gameoverwinwidget.h"
#include "ui_gameoverwinwidget.h"
#include "initialmenu.h"
#include "configuresmanage.h"
GameOverWinWidget::GameOverWinWidget(QWidget *parent) :
    QWidget(parent),
    ui(new Ui::GameOverWinWidget)
{
    ui->setupUi(this);

    this->setObjectName("GameOverWinWidget");
    this->setFixedSize(409, 624);
    this->setAttribute(Qt::WA_StyledBackground);
    this->setAttribute(Qt::WA_DeleteOnClose);

    this->setStyleSheet(
        "#GameOverWinWidget {"
        "border-image: url(:/img/ImagesForCapoo/WinWidBackground.png) 0 0 0 0 stretch stretch;"
        "}"
    );

    connect(ui->Exit,&QPushButton::clicked,this,&GameOverWinWidget::close);
    connect(ui->BackToInitialMenu,&QPushButton::clicked,this,&GameOverWinWidget::BackToInitialMenu);
}

GameOverWinWidget::~GameOverWinWidget()
{
    delete ui;
}

void GameOverWinWidget::BackToInitialMenu()
{
    this->close();
    InitialMenu* newgamewidget = new InitialMenu();
    newgamewidget->show();
}
